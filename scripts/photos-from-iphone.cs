// Writes down when and where the photos and videos on a connected iPhone were taken, one file for each year, such as
// photos-2024.txt. Traces reads them like the files of the shortcuts (docs/files.md). How to use it is in docs/shortcuts.md.
//
// The iPhone is opened for reading only. Each file passes through the memory of this computer, and no picture is stored.
// Nothing has to be installed: Windows has the compiler, and the interface to the phone (Windows Portable Devices) too.
//
//   photos-from-iphone.exe <folder> [first day] [last day] [largest video in MB, 0 for none]
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text;
using System.Text.RegularExpressions;

static class Program
{
    static readonly string[] Pictures = { ".heic", ".heif", ".jpg", ".jpeg", ".dng" };
    static readonly string[] Videos = { ".mov", ".mp4", ".m4v" };

    static int Main(string[] args)
    {
        if (args.Length == 0) { Console.WriteLine("photos-from-iphone.exe <folder> [first day] [last day] [largest video in MB, 0 for none]"); return 1; }
        string folder = args[0], first = args.Length > 1 ? args[1] : "0001-01-01", last = args.Length > 2 ? args[2] : "9999-12-31";
        long largest = (args.Length > 3 ? long.Parse(args[3]) : 150) << 20;
        // What was read is kept for each month, so a run goes on where the last one ended, such as when the cable came off.
        string progress = Path.Combine(folder, "progress");
        Directory.CreateDirectory(progress);
        using (IPhone phone = new IPhone())
        {
            // The phone sorts its files into months, such as 202411_a. The newest come first.
            Dictionary<string, string> months = new Dictionary<string, string>();
            foreach (string store in phone.Inside("DEVICE")) foreach (string id in phone.Inside(store)) months[phone.Describe(id).Name] = id;
            foreach (string month in months.Keys.OrderByDescending(name => name, StringComparer.Ordinal))
            {
                if (IsOutside(month, first, last)) continue;
                string done = Path.Combine(progress, month + ".txt");
                if (!File.Exists(done)) ReadMonth(phone, month, months[month], done, largest);
            }
        }
        WriteYears(progress, folder, first, last);
        return 0;
    }

    static bool IsOutside(string month, string first, string last)
    {
        int number;
        if (month.Length < 6 || !int.TryParse(month.Substring(0, 6), out number)) return false;
        return number < int.Parse(first.Substring(0, 4) + first.Substring(5, 2)) || number > int.Parse(last.Substring(0, 4) + last.Substring(5, 2));
    }

    static void ReadMonth(IPhone phone, string month, string id, string done, long largest)
    {
        string part = done + ".part";
        HashSet<string> known = new HashSet<string>(File.Exists(part) ? File.ReadAllLines(part).Select(line => line.Split('\t')[0]) : new string[0]);
        List<IPhone.Item> items = phone.Inside(id).Select(item => phone.Describe(item)).ToList();
        HashSet<string> pictures = new HashSet<string>(items.Where(item => Pictures.Contains(item.Kind)).Select(item => item.Stem));
        // A Live Photo has a video of the same name, and is no video of its own.
        List<IPhone.Item> wanted = items.Where(item => Pictures.Contains(item.Kind) || (Videos.Contains(item.Kind) && !pictures.Contains(item.Stem))).ToList();
        // Some files don't even tell their name. They can't be read either.
        int read = 0, placed = 0, large = 0, failed = items.Count(item => item.Kind == "");
        Stopwatch watch = Stopwatch.StartNew();
        List<IPhone.Item> left = wanted.Where(item => !known.Contains(item.Name)).ToList();
        using (StreamWriter output = new StreamWriter(part, true))
        {
            // Right after a break, the iPhone refuses some files and gives them a moment later.
            for (int round = 0; round < 2; round++)
            {
                List<IPhone.Item> refused = new List<IPhone.Item>();
                foreach (IPhone.Item item in left)
                {
                    bool isVideo = Videos.Contains(item.Kind);
                    if (isVideo && item.Size > largest) { large++; continue; }
                    try
                    {
                        string line = isVideo ? Metadata.OfVideo(phone.Read(item.Id)) : Metadata.OfPicture(phone.Read(item.Id));
                        if (line != null) placed++;
                        output.WriteLine(item.Name + "\t" + line);
                        output.Flush();
                        read++;
                    }
                    catch (COMException) { refused.Add(item); }
                }
                left = refused;
            }
        }
        failed += left.Count;
        Console.WriteLine("{0}: {1} read, {2} of them with a place, {3} videos too large, {4} could not be read, {5:0} s", month, read, placed, large, failed, watch.Elapsed.TotalSeconds);
        File.Move(part, done);
    }

    static void WriteYears(string progress, string folder, string first, string last)
    {
        IEnumerable<string> lines = Directory.GetFiles(progress, "*.txt").SelectMany(file => File.ReadAllLines(file)).Select(line => line.Split('\t')).Where(cells => cells.Length > 1 && cells[1] != "").Select(cells => cells[1]);
        // An edited picture lies next to the first one, with the same moment and place.
        foreach (IGrouping<string, string> year in lines.Where(line => string.CompareOrdinal(line.Substring(0, 10), first) >= 0 && string.CompareOrdinal(line.Substring(0, 10), last) <= 0).Distinct().OrderBy(line => line, StringComparer.Ordinal).GroupBy(line => line.Substring(0, 4)))
        {
            File.WriteAllLines(Path.Combine(folder, "photos-" + year.Key + ".txt"), year.ToArray());
            Console.WriteLine("photos-{0}.txt: {1} photos and videos", year.Key, year.Count());
        }
    }
}

/// <summary>The first and the last megabytes of a file. Pictures say when and where at the start, and videos at the end.</summary>
class Content
{
    const int Most = 4 << 20;
    public readonly byte[] Start = new byte[Most], End = new byte[2 * Most];
    public int StartLength, EndLength;

    public void Add(byte[] part, int length)
    {
        int free = Math.Min(length, Most - StartLength);
        if (free > 0) { Buffer.BlockCopy(part, 0, Start, StartLength, free); StartLength += free; }
        if (EndLength + length > End.Length)
        {
            Buffer.BlockCopy(End, EndLength - Most, End, 0, Most);
            EndLength = Most;
        }
        Buffer.BlockCopy(part, 0, End, EndLength, length);
        EndLength += length;
    }
}

/// <summary>When and where something was taken, as "2024-08-14T10:22:31+02:00 | 48.208204 | 16.373846", or nothing without a place.</summary>
static class Metadata
{
    static readonly Regex VideoPlace = new Regex(@"([+-]\d{2}\.\d{3,7})([+-]\d{3}\.\d{3,7})(?:[+-]\d+\.\d+)?/");
    static readonly Regex VideoTime = new Regex(@"(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})([+-]\d{2}):?(\d{2})");

    static string Line(string time, double lat, double lon)
    {
        DateTime moment;
        bool isRight = DateTime.TryParseExact(time.Substring(0, 19), "yyyy-MM-dd'T'HH:mm:ss", CultureInfo.InvariantCulture, DateTimeStyles.None, out moment);
        if (!isRight || double.IsNaN(lat) || double.IsNaN(lon) || Math.Abs(lat) > 90 || Math.Abs(lon) > 180 || (lat == 0 && lon == 0)) return null;
        return string.Format(CultureInfo.InvariantCulture, "{0} | {1:0.000000} | {2:0.000000}", time, lat, lon);
    }

    /// <summary>An iPhone writes both as text, such as +48.2082+016.3738+170.1/ and 2024-08-14T10:22:31+0200.</summary>
    public static string OfVideo(Content content)
    {
        Encoding bytes = Encoding.GetEncoding(28591);
        foreach (string text in new[] { bytes.GetString(content.End, 0, content.EndLength), bytes.GetString(content.Start, 0, content.StartLength) })
        {
            Match place = VideoPlace.Match(text), time = VideoTime.Match(text);
            if (place.Success && time.Success) return Line(time.Groups[1].Value + time.Groups[2].Value + ":" + time.Groups[3].Value, double.Parse(place.Groups[1].Value, CultureInfo.InvariantCulture), double.Parse(place.Groups[2].Value, CultureInfo.InvariantCulture));
        }
        return null;
    }

    /// <summary>
    /// HEIC and JPEG hold the same block (Exif), a table of numbered entries. Its time is the one on the clock there, with the
    /// time zone next to it since 2019. A date that was changed in Photos later isn't in it, so scans don't count for old years.
    /// </summary>
    public static string OfPicture(Content content)
    {
        int start = Find(content.Start, content.StartLength);
        if (start < 0) return null;
        Table table = new Table(content.Start, start, content.StartLength);
        int main = table.Number(4), exif = table.Pointer(main, 0x8769), gps = table.Pointer(main, 0x8825);
        string time = table.Text(exif, 0x9003);
        if (time.Length < 19) time = table.Text(exif, 0x9004);
        if (time.Length < 19) return null;
        string zone = table.Text(exif, 0x9011);
        double lat = table.Degrees(gps, 2), lon = table.Degrees(gps, 4);
        if (table.Text(gps, 1).StartsWith("S")) lat = -lat;
        if (table.Text(gps, 3).StartsWith("W")) lon = -lon;
        return Line(time.Substring(0, 10).Replace(':', '-') + "T" + time.Substring(11, 8) + (zone.Length == 6 ? zone : ""), lat, lon);
    }

    static int Find(byte[] b, int length)
    {
        // A raw picture is such a table itself.
        if (length > 8 && ((b[0] == 'M' && b[1] == 'M') || (b[0] == 'I' && b[1] == 'I'))) return 0;
        for (int i = 0; i + 8 < length; i++)
            if (b[i] == 'E' && b[i + 1] == 'x' && b[i + 2] == 'i' && b[i + 3] == 'f' && b[i + 4] == 0 && b[i + 5] == 0 && b[i + 6] == b[i + 7] && (b[i + 6] == 'M' || b[i + 6] == 'I')) return i + 6;
        return -1;
    }

    class Table
    {
        readonly byte[] b;
        readonly int start, end;
        readonly bool isBig;

        public Table(byte[] bytes, int start, int end) { b = bytes; this.start = start; this.end = end; isBig = b[start] == 'M'; }

        long Read(int at, int size)
        {
            long value = 0;
            if (at < 0 || start + at + size > end) return 0;
            for (int i = 0; i < size; i++) value = value << 8 | b[start + at + (isBig ? i : size - 1 - i)];
            return value;
        }

        public int Number(int at) { return (int)Read(at, 4); }

        /// <summary>Where the entry with this tag stands. Each has 12 bytes: tag, type, count, and the value or its place.</summary>
        int Entry(int table, int tag)
        {
            if (table > 0) for (int i = 0; i < Read(table, 2) && i < 300; i++) if (Read(table + 2 + i * 12, 2) == tag) return table + 2 + i * 12;
            return -1;
        }

        public int Pointer(int table, int tag) { int entry = Entry(table, tag); return entry < 0 ? 0 : Number(entry + 8); }

        public string Text(int table, int tag)
        {
            int entry = Entry(table, tag);
            if (entry < 0) return "";
            int length = Number(entry + 4), at = length > 4 ? Number(entry + 8) : entry + 8;
            return length < 1 || length > 200 || at < 0 || start + at + length > end ? "" : Encoding.ASCII.GetString(b, start + at, length).TrimEnd('\0', ' ');
        }

        /// <summary>Degrees, minutes and seconds, each as a fraction.</summary>
        public double Degrees(int table, int tag)
        {
            int entry = Entry(table, tag);
            if (entry < 0) return double.NaN;
            double sum = 0;
            for (int i = 0; i < 3; i++)
            {
                int at = Number(entry + 8) + i * 8;
                double below = Read(at + 4, 4);
                if (below != 0) sum += Read(at, 4) / below / Math.Pow(60, i);
            }
            return sum;
        }
    }
}

/// <summary>The files on a connected iPhone. It has to be unlocked once, and to trust this computer.</summary>
class IPhone : IDisposable
{
    public class Item
    {
        public string Id, Name;
        public long Size;
        public string Kind { get { return Path.GetExtension(Name).ToLowerInvariant(); } }
        public string Stem { get { return Path.GetFileNameWithoutExtension(Name).ToUpperInvariant(); } }
    }

    const string Object = "EF6B490D-5CD8-437A-AFFC-DA8B60EE4A3C", Client = "204D9F0C-2292-4080-9F42-40664E70F859";
    static PropertyKey name = new PropertyKey(Object, 4), fileName = new PropertyKey(Object, 12), size = new PropertyKey(Object, 11);
    static PropertyKey data = new PropertyKey("E81E79BE-34F0-41BF-B53F-F1A06AE87842", 0);
    readonly IPortableDevice device;
    readonly IPortableDeviceContent content;
    readonly IPortableDeviceProperties properties;
    readonly IPortableDeviceResources resources;
    readonly IPortableDeviceKeyCollection wanted;

    static T Make<T>(string id) { return (T)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid(id))); }

    public IPhone()
    {
        IPortableDeviceManager manager = Make<IPortableDeviceManager>("0af10cec-2ecd-4b92-9581-34f6ae0637f3");
        uint count = 0;
        manager.GetDevices(IntPtr.Zero, ref count);
        IntPtr list = Marshal.AllocCoTaskMem((int)count * IntPtr.Size);
        manager.GetDevices(list, ref count);
        // 05ac is Apple.
        string found = Enumerable.Range(0, (int)count).Select(i => Marshal.PtrToStringUni(Marshal.ReadIntPtr(list, i * IntPtr.Size))).FirstOrDefault(id => id.ToLowerInvariant().Contains("vid_05ac"));
        if (found == null) throw new Exception("No iPhone found. Connect it, unlock it, and tap Trust.");

        IPortableDeviceValues client = Make<IPortableDeviceValues>("0c15d503-d017-47ce-9016-7b3f978721cc");
        PropertyKey key = new PropertyKey(Client, 2);
        client.SetStringValue(ref key, "Photos from iPhone");
        const uint readingOnly = 0x80000000;
        key = new PropertyKey(Client, 9);
        client.SetUnsignedIntegerValue(ref key, readingOnly);
        device = Make<IPortableDevice>("728a21c5-3d9e-48d7-9810-864848f0f404");
        device.Open(found, client);
        device.Content(out content);
        content.Properties(out properties);
        content.Transfer(out resources);
        wanted = Make<IPortableDeviceKeyCollection>("de2d022d-2480-43be-97f0-d1fa2cf98f4f");
        wanted.Add(ref fileName);
        wanted.Add(ref name);
        wanted.Add(ref size);
    }

    public void Dispose() { device.Close(); }

    public List<string> Inside(string parent)
    {
        IEnumPortableDeviceObjectIDs all;
        content.EnumObjects(0, parent, null, out all);
        List<string> ids = new List<string>();
        IntPtr[] some = new IntPtr[200];
        for (uint got = 1; got > 0;)
        {
            got = 0;
            all.Next(200, some, ref got);
            for (int i = 0; i < got; i++) { ids.Add(Marshal.PtrToStringUni(some[i])); Marshal.FreeCoTaskMem(some[i]); }
        }
        return ids;
    }

    /// <summary>Takes about 70 milliseconds for each file, and sometimes needs to ask again.</summary>
    public Item Describe(string id)
    {
        for (int wait = 100; wait < 2000; wait *= 2)
        {
            try
            {
                IPortableDeviceValues values;
                properties.GetValues(id, wanted, out values);
                string text;
                ulong bytes;
                if (values.GetStringValue(ref fileName, out text) != 0 || string.IsNullOrEmpty(text)) values.GetStringValue(ref name, out text);
                values.GetUnsignedLargeIntegerValue(ref size, out bytes);
                Marshal.ReleaseComObject(values);
                if (!string.IsNullOrEmpty(text)) return new Item { Id = id, Name = text, Size = (long)bytes };
            }
            catch (COMException) { }
            catch (ArithmeticException) { }
            System.Threading.Thread.Sleep(wait);
        }
        return new Item { Id = id, Name = id, Size = 0 };
    }

    /// <summary>The whole file has to pass by. When it was left halfway, the iPhone refused the files after it.</summary>
    public Content Read(string id)
    {
        Content kept = new Content();
        IStream stream;
        uint best = 0;
        resources.GetStream(id, ref data, 0, ref best, out stream);
        IntPtr got = Marshal.AllocCoTaskMem(4);
        byte[] part = new byte[1 << 18];
        try
        {
            while (true)
            {
                stream.Read(part, part.Length, got);
                int length = Marshal.ReadInt32(got);
                if (length <= 0) return kept;
                kept.Add(part, length);
            }
        }
        finally
        {
            Marshal.FreeCoTaskMem(got);
            Marshal.ReleaseComObject(stream);
        }
    }
}

// The parts of Windows Portable Devices that are needed here, in the order in which Windows defines them.

[StructLayout(LayoutKind.Sequential, Pack = 4)]
struct PropertyKey
{
    public Guid Set;
    public uint Id;
    public PropertyKey(string set, uint id) { Set = new Guid(set); Id = id; }
}

[ComImport, Guid("a1567595-4c2f-4574-a6fa-ecef917b9a40"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IPortableDeviceManager
{
    [PreserveSig] int GetDevices(IntPtr ids, ref uint count);
}

[ComImport, Guid("625e2df8-6392-4cf0-9ad1-3cfa5f17775c"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IPortableDevice
{
    void Open([MarshalAs(UnmanagedType.LPWStr)] string id, IPortableDeviceValues client);
    void SendCommand(uint flags, IPortableDeviceValues parameters, out IPortableDeviceValues results);
    void Content(out IPortableDeviceContent content);
    void Capabilities(out IntPtr capabilities);
    void Cancel();
    void Close();
}

[ComImport, Guid("6a96ed84-7c73-4480-9938-bf5af477d426"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IPortableDeviceContent
{
    void EnumObjects(uint flags, [MarshalAs(UnmanagedType.LPWStr)] string parent, IPortableDeviceValues filter, out IEnumPortableDeviceObjectIDs ids);
    void Properties(out IPortableDeviceProperties properties);
    void Transfer(out IPortableDeviceResources resources);
}

[ComImport, Guid("10ece955-cf41-4728-bfa0-41eedf1bbf19"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IEnumPortableDeviceObjectIDs
{
    [PreserveSig] int Next(uint count, [Out, MarshalAs(UnmanagedType.LPArray, SizeParamIndex = 0)] IntPtr[] ids, ref uint got);
}

[ComImport, Guid("7f6d695c-03df-4439-a809-59266beee3a6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IPortableDeviceProperties
{
    void GetSupportedProperties([MarshalAs(UnmanagedType.LPWStr)] string id, out IPortableDeviceKeyCollection keys);
    void GetPropertyAttributes([MarshalAs(UnmanagedType.LPWStr)] string id, ref PropertyKey key, out IPortableDeviceValues values);
    void GetValues([MarshalAs(UnmanagedType.LPWStr)] string id, IPortableDeviceKeyCollection keys, out IPortableDeviceValues values);
}

[ComImport, Guid("fd8878ac-d841-4d17-891c-e6829cdb6934"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IPortableDeviceResources
{
    void GetSupportedResources([MarshalAs(UnmanagedType.LPWStr)] string id, out IPortableDeviceKeyCollection keys);
    void GetResourceAttributes([MarshalAs(UnmanagedType.LPWStr)] string id, ref PropertyKey key, out IPortableDeviceValues values);
    void GetStream([MarshalAs(UnmanagedType.LPWStr)] string id, ref PropertyKey key, uint mode, ref uint best, out IStream stream);
}

[ComImport, Guid("dada2357-e0ad-492e-98db-dd61c53ba353"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IPortableDeviceKeyCollection
{
    void GetCount(ref uint count);
    void GetAt(uint index, ref PropertyKey key);
    void Add(ref PropertyKey key);
}

[ComImport, Guid("6848f6f2-3155-4f86-b6f5-263eeeab3143"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IPortableDeviceValues
{
    void GetCount(ref uint count);
    void GetAt(uint index, ref PropertyKey key, IntPtr value);
    void SetValue(ref PropertyKey key, IntPtr value);
    void GetValue(ref PropertyKey key, IntPtr value);
    void SetStringValue(ref PropertyKey key, [MarshalAs(UnmanagedType.LPWStr)] string value);
    [PreserveSig] int GetStringValue(ref PropertyKey key, [MarshalAs(UnmanagedType.LPWStr)] out string value);
    void SetUnsignedIntegerValue(ref PropertyKey key, uint value);
    [PreserveSig] int GetUnsignedIntegerValue(ref PropertyKey key, out uint value);
    void SetSignedIntegerValue(ref PropertyKey key, int value);
    [PreserveSig] int GetSignedIntegerValue(ref PropertyKey key, out int value);
    void SetUnsignedLargeIntegerValue(ref PropertyKey key, ulong value);
    [PreserveSig] int GetUnsignedLargeIntegerValue(ref PropertyKey key, out ulong value);
}

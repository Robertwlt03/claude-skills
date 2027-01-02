using System;
using System.IO;
using System.Text;
using UnityEngine;

namespace Game
{
    public enum LoadedFrom
    {
        Nothing,
        Main,
        Backup,
        NewerGame,
    }

    /// <summary>
    /// Writes to a temporary file first and keeps the last good file as a backup. A damaged file
    /// never replaces that backup, and a file from a newer game is never overwritten.
    /// </summary>
    public sealed class SaveStore
    {
        private enum FileState
        {
            Missing,
            Damaged,
            Newer,
            Good,
        }

        [Serializable]
        private sealed class Header
        {
            public int version = 0;
        }

        private readonly string folder;
        private readonly string main;
        private readonly string backup;
        private readonly string temporary;
        private readonly string damaged;
        private bool locked;

        public SaveStore(string folder)
        {
            this.folder = folder;
            main = Path.Combine(folder, "save.json");
            backup = Path.Combine(folder, "save.backup.json");
            temporary = Path.Combine(folder, "save.writing.json");
            damaged = Path.Combine(folder, "save.damaged.json");
        }

        public SaveData Load(out LoadedFrom from)
        {
            locked = false;
            from = LoadedFrom.Nothing;
            FileState state = Read(main, out SaveData data);
            if (state == FileState.Good)
            {
                from = LoadedFrom.Main;
                return data;
            }

            if (state != FileState.Newer)
            {
                state = Read(backup, out data);
                if (state == FileState.Good)
                {
                    from = LoadedFrom.Backup;
                    return data;
                }
            }

            if (state == FileState.Newer)
            {
                locked = true;
                from = LoadedFrom.NewerGame;
            }

            return new SaveData();
        }

        /// <summary>Returns false if the file belongs to a newer game and was left alone.</summary>
        public bool Save(SaveData data)
        {
            if (locked)
            {
                return false;
            }

            Directory.CreateDirectory(folder);
            byte[] bytes = new UTF8Encoding(false).GetBytes(JsonUtility.ToJson(data, true));
            using (var stream = new FileStream(temporary, FileMode.Create, FileAccess.Write))
            {
                stream.Write(bytes, 0, bytes.Length);
                stream.Flush(true);
            }

            switch (Read(main, out _))
            {
                case FileState.Newer:
                    File.Delete(temporary);
                    return false;
                case FileState.Good:
                    File.Replace(temporary, main, backup);
                    return true;
                case FileState.Damaged:
                    File.Delete(damaged);
                    File.Move(main, damaged);
                    break;
            }

            File.Move(temporary, main);
            return true;
        }

        private static FileState Read(string path, out SaveData data)
        {
            data = null;
            if (!File.Exists(path))
            {
                return FileState.Missing;
            }

            try
            {
                string text = File.ReadAllText(path);
                Header header = JsonUtility.FromJson<Header>(text);
                if (header == null || header.version < 1)
                {
                    return FileState.Damaged;
                }

                if (header.version > SaveData.Current)
                {
                    return FileState.Newer;
                }

                data = header.version == 1
                    ? FromV1(JsonUtility.FromJson<SaveDataV1>(text))
                    : JsonUtility.FromJson<SaveData>(text);
                return FileState.Good;
            }
            catch (Exception error) when (error is ArgumentException || error is IOException)
            {
                Debug.LogWarning($"Save file not readable: {path}: {error.Message}");
                return FileState.Damaged;
            }
        }

        private static SaveData FromV1(SaveDataV1 old)
        {
            return new SaveData { wins = old.won };
        }
    }
}

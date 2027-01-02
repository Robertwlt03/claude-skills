using System.IO;
using NUnit.Framework;

namespace Game.Tests
{
    public sealed class SaveTests
    {
        /// <summary>A real file of version 1. Keep one for every released version.</summary>
        private const string SavedByVersion1 = "{\"version\":1,\"won\":3}";

        private string folder;

        private string Main => Path.Combine(folder, "save.json");

        [SetUp]
        public void MakeFolder()
        {
            folder = Path.Combine(Path.GetTempPath(), "Spiel \u00fc " + Path.GetRandomFileName());
            Directory.CreateDirectory(folder);
        }

        [TearDown]
        public void RemoveFolder()
        {
            Directory.Delete(folder, true);
        }

        [Test]
        public void WhatIsSavedComesBack()
        {
            new SaveStore(folder).Save(new SaveData { wins = 4, bestSecondsLeft = 1.5f });
            SaveData data = new SaveStore(folder).Load(out LoadedFrom from);
            Assert.That(from, Is.EqualTo(LoadedFrom.Main));
            Assert.That(data.wins, Is.EqualTo(4));
            Assert.That(data.bestSecondsLeft, Is.EqualTo(1.5f));
        }

        [Test]
        public void AnOldSaveIsTranslated()
        {
            File.WriteAllText(Main, SavedByVersion1);
            SaveData data = new SaveStore(folder).Load(out LoadedFrom from);
            Assert.That(from, Is.EqualTo(LoadedFrom.Main));
            Assert.That(data.wins, Is.EqualTo(3));
            Assert.That(data.version, Is.EqualTo(SaveData.Current));
        }

        [Test]
        public void ADamagedFileFallsBackAndNeverReplacesTheBackup()
        {
            var saves = new SaveStore(folder);
            saves.Save(new SaveData { wins = 1 });
            saves.Save(new SaveData { wins = 2 });
            File.WriteAllText(Main, "{\"version\":2,\"wi");

            SaveData data = saves.Load(out LoadedFrom from);
            Assert.That(from, Is.EqualTo(LoadedFrom.Backup));
            Assert.That(data.wins, Is.EqualTo(1));

            saves.Save(new SaveData { wins = 9 });
            File.WriteAllText(Main, string.Empty);
            data = saves.Load(out from);
            Assert.That(from, Is.EqualTo(LoadedFrom.Backup));
            Assert.That(data.wins, Is.EqualTo(1));
        }

        [Test]
        public void ASaveOfANewerGameIsLeftAlone()
        {
            const string newer = "{\"version\":99,\"wins\":50}";
            File.WriteAllText(Main, newer);
            var saves = new SaveStore(folder);
            saves.Load(out LoadedFrom from);
            Assert.That(from, Is.EqualTo(LoadedFrom.NewerGame));
            Assert.That(saves.Save(new SaveData()), Is.False);
            Assert.That(File.ReadAllText(Main), Is.EqualTo(newer));
        }
    }
}

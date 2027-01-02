using System;

namespace Game
{
    /// <summary>
    /// What a save file holds. For a new shape: raise Current, add the old shape below, translate
    /// it in SaveStore and add a test with an old file.
    /// </summary>
    [Serializable]
    public sealed class SaveData
    {
        public const int Current = 2;

        public int version = Current;
        public int wins;

        /// <summary>Most seconds left at a win. 0 means no win yet.</summary>
        public float bestSecondsLeft;
    }

    /// <summary>Version 1 knew only the number of wins, under another name.</summary>
    [Serializable]
    public sealed class SaveDataV1
    {
        public int version;
        public int won;
    }
}

using System;

namespace Game.Core
{
    /// <summary>All numbers of the game with their unit. The rules never write them.</summary>
    [Serializable]
    public sealed class RulesTuning
    {
        /// <summary>Meters per second.</summary>
        public float speed = 6f;

        /// <summary>Length of a round in seconds.</summary>
        public float seconds = 30f;

        /// <summary>Coins needed to win.</summary>
        public int coinsToWin = 5;

        /// <summary>Distance in meters at which a coin counts as collected.</summary>
        public float reach = 0.6f;

        /// <summary>Half the width of the field in meters.</summary>
        public float halfWidth = 8f;

        /// <summary>Half the height of the field in meters.</summary>
        public float halfHeight = 4f;
    }
}

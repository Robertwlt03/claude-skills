namespace Game.Core
{
    /// <summary>
    /// Seeded numbers (mulberry32, public domain). Its whole state is one number, so it can be
    /// saved, and it does not depend on how a .NET runtime implements System.Random.
    /// </summary>
    public sealed class GameRandom
    {
        public uint State { get; private set; }

        public GameRandom(uint seed)
        {
            State = seed;
        }

        public uint NextUInt()
        {
            unchecked
            {
                State += 0x6D2B79F5u;
                uint t = State;
                t = (t ^ (t >> 15)) * (t | 1u);
                t ^= t + (t ^ (t >> 7)) * (t | 61u);
                return t ^ (t >> 14);
            }
        }

        /// <summary>A number from min up to, but not including, max.</summary>
        public double Range(double min, double max)
        {
            return min + NextUInt() / 4294967296.0 * (max - min);
        }
    }
}

using System;
using System.Globalization;

namespace Game.Core
{
    public enum Phase
    {
        Playing,
        Won,
        Lost,
    }

    /// <summary>
    /// The whole game without a picture. Time passes in fixed steps, so 30 and 240 frames per
    /// second give the same result.
    /// </summary>
    public sealed class GameRules
    {
        public const int StepsPerSecond = 60;
        private const double StepSeconds = 1.0 / StepsPerSecond;

        /// <summary>A longer frame is cut, so a hitch causes no burst of steps.</summary>
        private const double LongestFrame = 0.25;

        private readonly RulesTuning tuning;
        private GameRandom random;
        private double waiting;

        public Phase Phase { get; private set; }
        public int Tick { get; private set; }
        public int Coins { get; private set; }
        public double PlayerX { get; private set; }
        public double PlayerY { get; private set; }
        public double CoinX { get; private set; }
        public double CoinY { get; private set; }

        public double SecondsLeft =>
            Math.Max(0.0, tuning.seconds - Tick / (double)StepsPerSecond);

        public GameRules(RulesTuning tuning, uint seed)
        {
            this.tuning = tuning ?? throw new ArgumentNullException(nameof(tuning));
            Restart(seed);
        }

        /// <summary>Sets every value, also later ones: a restart equals a new start.</summary>
        public void Restart(uint seed)
        {
            random = new GameRandom(seed);
            waiting = 0;
            Phase = Phase.Playing;
            Tick = 0;
            Coins = 0;
            PlayerX = 0;
            PlayerY = 0;
            PlaceCoin();
        }

        /// <summary>Lets time pass while the player holds a direction between -1 and 1.</summary>
        public void Advance(double seconds, double moveX, double moveY)
        {
            waiting += Math.Min(Math.Max(seconds, 0.0), LongestFrame);
            // The small allowance keeps rounding from moving a step into the next frame.
            while (waiting + 1e-9 >= StepSeconds)
            {
                waiting -= StepSeconds;
                Step(moveX, moveY);
            }
        }

        /// <summary>All values that decide the game, for comparing two runs.</summary>
        public string Fingerprint()
        {
            return string.Format(
                CultureInfo.InvariantCulture,
                "{0} tick={1} coins={2} player={3:F4},{4:F4} coin={5:F4},{6:F4} random={7}",
                Phase, Tick, Coins, PlayerX, PlayerY, CoinX, CoinY, random.State);
        }

        private void Step(double moveX, double moveY)
        {
            if (Phase != Phase.Playing)
            {
                return;
            }

            Tick++;
            // Without this a diagonal would be faster than a straight line.
            double length = Math.Max(1.0, Math.Sqrt(moveX * moveX + moveY * moveY));
            double distance = tuning.speed * StepSeconds / length;
            PlayerX = Clamp(PlayerX + moveX * distance, tuning.halfWidth);
            PlayerY = Clamp(PlayerY + moveY * distance, tuning.halfHeight);

            double x = CoinX - PlayerX;
            double y = CoinY - PlayerY;
            if (x * x + y * y <= tuning.reach * tuning.reach)
            {
                Coins++;
                PlaceCoin();
            }

            if (Coins >= tuning.coinsToWin)
            {
                Phase = Phase.Won;
            }
            else if (SecondsLeft <= 0)
            {
                Phase = Phase.Lost;
            }
        }

        private void PlaceCoin()
        {
            CoinX = random.Range(-tuning.halfWidth, tuning.halfWidth);
            CoinY = random.Range(-tuning.halfHeight, tuning.halfHeight);
        }

        private static double Clamp(double value, double limit)
        {
            return Math.Min(Math.Max(value, -limit), limit);
        }
    }
}

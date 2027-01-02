using System;
using Game.Core;
using NUnit.Framework;

namespace Game.Tests
{
    public sealed class RulesTests
    {
        private static GameRules NewGame(uint seed = 1)
        {
            return new GameRules(new RulesTuning(), seed);
        }

        /// <summary>A simple player: walks straight to the coin.</summary>
        private static void PlayToTheEnd(GameRules game)
        {
            for (int i = 0; i < 2000 && game.Phase == Phase.Playing; i++)
            {
                game.Advance(
                    1.0 / 60, Toward(game.CoinX - game.PlayerX), Toward(game.CoinY - game.PlayerY));
            }
        }

        private static double Toward(double distance)
        {
            return Math.Abs(distance) < 0.1 ? 0 : Math.Sign(distance);
        }

        [Test]
        public void WalkingToTheCoinsWins([Values(1u, 2u, 3u, 40u)] uint seed)
        {
            GameRules game = NewGame(seed);
            PlayToTheEnd(game);
            Assert.That(game.Phase, Is.EqualTo(Phase.Won), game.Fingerprint());
        }

        [Test]
        public void DoingNothingLosesWhenTheTimeIsUp()
        {
            GameRules game = NewGame();
            for (int i = 0; i < 1799; i++)
            {
                game.Advance(1.0 / 60, 0, 0);
            }

            Assert.That(game.Phase, Is.EqualTo(Phase.Playing), game.Fingerprint());
            game.Advance(1.0 / 60, 0, 0);
            Assert.That(game.Phase, Is.EqualTo(Phase.Lost), game.Fingerprint());
        }

        [Test]
        public void RestartAfterALossEqualsAFreshStart()
        {
            GameRules game = NewGame();
            for (int i = 0; i < 200; i++)
            {
                game.Advance(0.25, 1, 0.01);
            }

            Assert.That(game.Phase, Is.EqualTo(Phase.Lost), game.Fingerprint());
            game.Restart(1);
            Assert.That(game.Fingerprint(), Is.EqualTo(NewGame().Fingerprint()));
        }

        [Test]
        public void EveryFrameRateGivesTheSameGame([Values(30, 144, 240)] int framesPerSecond)
        {
            Assert.That(
                ZigZag(framesPerSecond).Fingerprint(), Is.EqualTo(ZigZag(60).Fingerprint()));
        }

        private static GameRules ZigZag(int framesPerSecond)
        {
            GameRules game = NewGame(7);
            for (int half = 0; half < 20; half++)
            {
                for (int frame = 0; frame < framesPerSecond / 2; frame++)
                {
                    game.Advance(1.0 / framesPerSecond, half % 2 == 0 ? 1 : -1, 0.1);
                }
            }

            return game;
        }

        [Test]
        public void TheRandomNumbersNeverChange()
        {
            var random = new GameRandom(1);
            uint[] numbers = { random.NextUInt(), random.NextUInt(), random.NextUInt() };
            Assert.That(numbers, Is.EqualTo(new[] { 2693262067u, 11749833u, 2265367787u }));
        }
    }
}

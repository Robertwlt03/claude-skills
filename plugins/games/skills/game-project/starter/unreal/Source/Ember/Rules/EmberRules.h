// The rules of the game. Nothing of Unreal in here, so they can be tested without the engine.
// Move through the dark, collect embers, win with enough of them, lose when the warmth is gone.
#pragma once

#include <cstdint>

namespace Ember
{
    // Time moves in steps of this length, whatever the frame rate is.
    constexpr double StepSeconds = 1.0 / 60.0;
    // After a hitch the game slows down instead of jumping ahead.
    constexpr double LongestFrame = 0.25;

    struct FTuning
    {
        double FieldHalfWidth = 1600.0;  // cm
        double FieldHalfHeight = 900.0;  // cm
        double Reach = 70.0;             // cm between player and ember
        double WalkSpeed = 620.0;        // cm per second
        double StartWarmth = 12.0;       // seconds left at the start
        double WarmthPerEmber = 4.0;     // seconds
        double MaxWarmth = 16.0;         // seconds
        int EmbersToWin = 10;
    };

    enum class EPhase { Ready, Play, Won, Lost };

    struct FPoint
    {
        double X = 0.0;
        double Y = 0.0;
    };

    // A direction; longer than 1 counts as 1, so diagonals are not faster.
    struct FInput
    {
        double X = 0.0;
        double Y = 0.0;
    };

    // Chance that comes from a seed alone: same seed, same game.
    class FRandom
    {
    public:
        explicit FRandom(std::uint64_t Seed) : State(Seed) {}
        double Range(double Low, double High);

    private:
        std::uint64_t State;
    };

    struct FState
    {
        EPhase Phase = EPhase::Ready;
        FPoint Player;
        FPoint Ember;
        double Warmth = 0.0;  // seconds
        int Embers = 0;
        int Steps = 0;

        double Seconds() const { return Steps * StepSeconds; }
        bool IsOver() const { return Phase == EPhase::Won || Phase == EPhase::Lost; }
    };

    class FRules
    {
    public:
        FRules(const FTuning& InTuning, std::uint64_t InSeed);

        // Puts every value back to the start of a game with this seed.
        void Restart(std::uint64_t InSeed);
        // Plays as many whole steps as fit and keeps the rest of the time for the next frame.
        void Advance(double Seconds, const FInput& Input);

        const FState& State() const { return Current; }
        const FTuning& Tuning() const { return Numbers; }

    private:
        void Step(const FInput& Input);
        void Move(const FInput& Input);
        void PlaceEmber();
        bool IsInReach() const;

        FTuning Numbers;
        FRandom Random;
        FState Current;
        double Unspent = 0.0;  // seconds
    };
}

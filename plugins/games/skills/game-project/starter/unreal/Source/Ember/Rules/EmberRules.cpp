#include "Rules/EmberRules.h"

#include <algorithm>
#include <cmath>

namespace Ember
{
    // SplitMix64 by Sebastiano Vigna, in the public domain.
    double FRandom::Range(double Low, double High)
    {
        State += 0x9E3779B97F4A7C15ull;
        std::uint64_t Mixed = State;
        Mixed = (Mixed ^ (Mixed >> 30)) * 0xBF58476D1CE4E5B9ull;
        Mixed = (Mixed ^ (Mixed >> 27)) * 0x94D049BB133111EBull;
        Mixed ^= Mixed >> 31;
        // The upper 53 bits fill a double exactly.
        const double Share = static_cast<double>(Mixed >> 11) / 9007199254740992.0;
        return Low + (High - Low) * Share;
    }

    FRules::FRules(const FTuning& InTuning, std::uint64_t InSeed)
        : Numbers(InTuning), Random(InSeed)
    {
        Restart(InSeed);
    }

    void FRules::Restart(std::uint64_t InSeed)
    {
        Random = FRandom(InSeed);
        Current = FState();
        Unspent = 0.0;
        Current.Warmth = Numbers.StartWarmth;
        PlaceEmber();
    }

    void FRules::Advance(double Seconds, const FInput& Input)
    {
        Unspent += std::min(Seconds, LongestFrame);
        while (Unspent >= StepSeconds)
        {
            Unspent -= StepSeconds;
            Step(Input);
        }
    }

    void FRules::Step(const FInput& Input)
    {
        const bool bMoves = Input.X != 0.0 || Input.Y != 0.0;
        if (Current.Phase == EPhase::Ready && bMoves)
        {
            Current.Phase = EPhase::Play;
        }
        if (Current.Phase != EPhase::Play)
        {
            return;
        }
        ++Current.Steps;
        Move(Input);
        Current.Warmth -= StepSeconds;
        if (IsInReach())
        {
            ++Current.Embers;
            Current.Warmth = std::min(Current.Warmth + Numbers.WarmthPerEmber, Numbers.MaxWarmth);
            PlaceEmber();
        }
        if (Current.Embers >= Numbers.EmbersToWin)
        {
            Current.Phase = EPhase::Won;
        }
        else if (Current.Warmth <= 0.0)
        {
            Current.Warmth = 0.0;
            Current.Phase = EPhase::Lost;
        }
    }

    void FRules::Move(const FInput& Input)
    {
        const double Length = std::max(1.0, std::hypot(Input.X, Input.Y));
        const double Distance = Numbers.WalkSpeed * StepSeconds / Length;
        Current.Player.X = std::clamp(Current.Player.X + Input.X * Distance,
            -Numbers.FieldHalfWidth, Numbers.FieldHalfWidth);
        Current.Player.Y = std::clamp(Current.Player.Y + Input.Y * Distance,
            -Numbers.FieldHalfHeight, Numbers.FieldHalfHeight);
    }

    void FRules::PlaceEmber()
    {
        const double Width = Numbers.FieldHalfWidth - Numbers.Reach;
        const double Height = Numbers.FieldHalfHeight - Numbers.Reach;
        // Never under the player's feet. The limit keeps odd tuning values from hanging the game.
        for (int Try = 0; Try < 16; ++Try)
        {
            Current.Ember.X = Random.Range(-Width, Width);
            Current.Ember.Y = Random.Range(-Height, Height);
            if (!IsInReach())
            {
                return;
            }
        }
    }

    bool FRules::IsInReach() const
    {
        return std::hypot(Current.Ember.X - Current.Player.X, Current.Ember.Y - Current.Player.Y)
            <= Numbers.Reach;
    }
}

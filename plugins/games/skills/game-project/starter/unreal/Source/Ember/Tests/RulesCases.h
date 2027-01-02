// The checks of the rules in plain C++, so they run inside Unreal and without it.
#pragma once

#include <cmath>
#include <initializer_list>

#include "Rules/EmberRules.h"

namespace EmberCases
{
    using namespace Ember;

    struct FCase
    {
        const char* Name;
        bool (*Holds)();
    };

    inline FInput Toward(const FPoint& From, const FPoint& To)
    {
        const double Length = std::hypot(To.X - From.X, To.Y - From.Y);
        return Length > 0.0 ? FInput{(To.X - From.X) / Length, (To.Y - From.Y) / Length} : FInput{};
    }

    inline void PlayToTheEnd(FRules& Rules, bool bCollects)
    {
        // 10 minutes are far more than the warmth can last.
        for (int Frame = 0; Frame < 36000 && !Rules.State().IsOver(); ++Frame)
        {
            const FState& State = Rules.State();
            const FInput Away{1, 0};
            Rules.Advance(StepSeconds, bCollects ? Toward(State.Player, State.Ember) : Away);
        }
    }

    inline bool IsSame(const FState& A, const FState& B)
    {
        return A.Phase == B.Phase && A.Steps == B.Steps && A.Embers == B.Embers
            && A.Warmth == B.Warmth && A.Player.X == B.Player.X && A.Player.Y == B.Player.Y
            && A.Ember.X == B.Ember.X && A.Ember.Y == B.Ember.Y;
    }

    inline bool WaitsForFirstInput()
    {
        FRules Rules(FTuning{}, 1);
        Rules.Advance(0.2, FInput{});
        return Rules.State().Phase == EPhase::Ready && Rules.State().Steps == 0;
    }

    inline bool CanBeWon()
    {
        FRules Rules(FTuning{}, 1);
        PlayToTheEnd(Rules, true);
        return Rules.State().Phase == EPhase::Won
            && Rules.State().Embers == Rules.Tuning().EmbersToWin;
    }

    inline bool CanBeLost()
    {
        FRules Rules(FTuning{}, 1);
        PlayToTheEnd(Rules, false);
        return Rules.State().Phase == EPhase::Lost && Rules.State().Warmth == 0.0;
    }

    inline bool RestartIsAFreshStart()
    {
        FRules Rules(FTuning{}, 1);
        PlayToTheEnd(Rules, false);
        Rules.Advance(StepSeconds * 0.9, FInput{1, 0});
        Rules.Restart(7);
        FRules Fresh(FTuning{}, 7);
        // Half a step shows whether time from the last game is left over.
        Rules.Advance(StepSeconds * 0.5, FInput{1, 0});
        Fresh.Advance(StepSeconds * 0.5, FInput{1, 0});
        if (!IsSame(Rules.State(), Fresh.State()))
        {
            return false;
        }
        PlayToTheEnd(Rules, true);
        PlayToTheEnd(Fresh, true);
        return IsSame(Rules.State(), Fresh.State());
    }

    inline bool SeedDecidesTheGame()
    {
        const FRules First(FTuning{}, 5);
        const FRules Same(FTuning{}, 5);
        const FRules Other(FTuning{}, 6);
        return IsSame(First.State(), Same.State()) && !IsSame(First.State(), Other.State());
    }

    inline bool SameSpeedAtEveryFrameRate()
    {
        for (const int Rate : {30, 60, 144, 240})
        {
            FRules Rules(FTuning{}, 1);
            for (int Frame = 0; Frame < Rate; ++Frame)
            {
                Rules.Advance(1.0 / Rate, FInput{1, 0});
            }
            // Rounding may leave the last step for the next frame.
            if (std::abs(Rules.State().Steps - 60) > 1)
            {
                return false;
            }
        }
        return true;
    }

    inline bool DiagonalIsNotFaster()
    {
        FRules Rules(FTuning{}, 1);
        Rules.Advance(0.25, FInput{1, 1});
        const FPoint& At = Rules.State().Player;
        return std::hypot(At.X, At.Y) <= Rules.Tuning().WalkSpeed * 0.25 + 1e-6;
    }

    constexpr FCase All[] = {
        {"waits for the first input", WaitsForFirstInput},
        {"can be won", CanBeWon},
        {"can be lost", CanBeLost},
        {"restart is a fresh start", RestartIsAFreshStart},
        {"the seed decides the game", SeedDecidesTheGame},
        {"same speed at every frame rate", SameSpeedAtEveryFrameRate},
        {"diagonal is not faster", DiagonalIsNotFaster},
    };
}

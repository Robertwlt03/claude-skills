#include "Play/EmberHUD.h"

#include "Engine/Canvas.h"
#include "Engine/GameInstance.h"
#include "Engine/World.h"
#include "Play/EmberGameMode.h"
#include "Save/EmberSave.h"

#define LOCTEXT_NAMESPACE "Ember"

namespace
{
    FText Headline(const Ember::FState& State, int32 EmbersToWin)
    {
        switch (State.Phase)
        {
        case Ember::EPhase::Ready:
            return FText::Format(LOCTEXT("Ready", "Collect {0} embers before the cold gets you"),
                EmbersToWin);
        case Ember::EPhase::Won:
            return LOCTEXT("Won", "Warm at last. R or the top button: again");
        case Ember::EPhase::Lost:
            return LOCTEXT("Lost", "The cold got you. R or the top button: again");
        default:
            return FText::Format(LOCTEXT("Play", "Embers {0} of {1}   Warmth {2} s"),
                State.Embers, EmbersToWin, FMath::CeilToInt32(State.Warmth));
        }
    }

    FText Best(int32 Milliseconds)
    {
        return Milliseconds == 0 ? LOCTEXT("NoBest", "No win yet")
                                 : FText::Format(LOCTEXT("Best", "Best time {0} s"),
                                       FText::AsNumber(Milliseconds / 1000.0));
    }
}

void AEmberHUD::DrawHUD()
{
    Super::DrawHUD();
    const AEmberGameMode* Mode = GetWorld()->GetAuthGameMode<AEmberGameMode>();
    if (!Mode)
    {
        return;
    }
    const Ember::FRules& Rules = Mode->Rules();
    const Ember::FState& State = Rules.State();
    const float Scale = Canvas->ClipY / (2.2f * Rules.Tuning().FieldHalfHeight);

    const auto Square = [this, Scale](const Ember::FPoint& At, float Half, FLinearColor Color)
    {
        // The rules count Y upwards, the screen counts it downwards.
        DrawRect(Color, Canvas->ClipX / 2 + (At.X - Half) * Scale,
            Canvas->ClipY / 2 - (At.Y + Half) * Scale, 2 * Half * Scale, 2 * Half * Scale);
    };
    DrawRect(FLinearColor(0.01f, 0.01f, 0.03f), 0, 0, Canvas->ClipX, Canvas->ClipY);
    Square(State.Ember, 30, FLinearColor(1.0f, 0.45f, 0.1f));
    Square(State.Player, 40, FLinearColor::White);

    const float TextScale = Canvas->ClipY / 540.0f;
    DrawText(Headline(State, Rules.Tuning().EmbersToWin).ToString(), FLinearColor::White,
        20 * TextScale, 16 * TextScale, nullptr, TextScale);
    const auto* Saves = GetGameInstance()->GetSubsystem<UEmberSaveSubsystem>();
    DrawText(Best(Saves->Get().BestMilliseconds).ToString(), FLinearColor::Gray,
        20 * TextScale, 40 * TextScale, nullptr, TextScale);
}

#undef LOCTEXT_NAMESPACE

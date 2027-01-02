#include "Play/EmberGameMode.h"

#include "Engine/GameInstance.h"
#include "GameFramework/Pawn.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"
#include "Play/EmberHUD.h"
#include "Play/EmberPlayerController.h"
#include "Rules/EmberTuning.h"
#include "Save/EmberSave.h"

DEFINE_LOG_CATEGORY_STATIC(LogEmber, Log, All);

AEmberGameMode::AEmberGameMode()
{
    PrimaryActorTick.bCanEverTick = true;
    DefaultPawnClass = APawn::StaticClass();
    PlayerControllerClass = AEmberPlayerController::StaticClass();
    HUDClass = AEmberHUD::StaticClass();
}

// Before BeginPlay, because the display may ask for the rules earlier.
void AEmberGameMode::InitGame(const FString& Map, const FString& Options, FString& Error)
{
    Super::InitGame(Map, Options, Error);
    CurrentSeed = FPlatformTime::Cycles64();
    FParse::Value(FCommandLine::Get(), TEXT("EmberSeed="), CurrentSeed);
    Game = MakeUnique<Ember::FRules>(GetDefault<UEmberTuning>()->ToRules(), CurrentSeed);
}

void AEmberGameMode::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    const bool bWasOver = Game->State().IsOver();
    Game->Advance(DeltaSeconds, Move);
    if (!bWasOver && Game->State().IsOver())
    {
        OnEnd();
    }
}

void AEmberGameMode::RestartGame()
{
    Move = {};
    Game->Restart(++CurrentSeed);
}

void AEmberGameMode::OnEnd()
{
    const Ember::FState& State = Game->State();
    const bool bWon = State.Phase == Ember::EPhase::Won;
    // A script waits for this line; see the smoke action of the check.
    UE_LOG(LogEmber, Display, TEXT("EMBER RESULT %s seed=%llu embers=%d seconds=%.2f"),
        bWon ? TEXT("won") : TEXT("lost"), CurrentSeed, State.Embers, State.Seconds());
    if (bWon)
    {
        GetGameInstance()->GetSubsystem<UEmberSaveSubsystem>()->RecordWin(
            FMath::RoundToInt32(State.Seconds() * 1000.0));
    }
}

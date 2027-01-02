// Runs the rules in fixed steps and hands the result to save and display.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "Rules/EmberRules.h"
#include "EmberGameMode.generated.h"

UCLASS()
class EMBER_API AEmberGameMode : public AGameModeBase
{
    GENERATED_BODY()

public:
    AEmberGameMode();
    virtual void InitGame(const FString& Map, const FString& Options, FString& Error) override;
    virtual void Tick(float DeltaSeconds) override;

    void SetMove(const FVector2D& Direction) { Move = {Direction.X, Direction.Y}; }
    void RestartGame();

    const Ember::FRules& Rules() const { return *Game; }
    uint64 Seed() const { return CurrentSeed; }

private:
    void OnEnd();

    TUniquePtr<Ember::FRules> Game;
    Ember::FInput Move;
    uint64 CurrentSeed = 1;
};

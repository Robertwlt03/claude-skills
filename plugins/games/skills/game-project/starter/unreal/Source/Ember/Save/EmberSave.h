// What stays after the game is closed, with a version, upgrade steps and two slots.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/SaveGame.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "EmberSave.generated.h"

UCLASS()
class EMBER_API UEmberSave : public USaveGame
{
    GENERATED_BODY()

public:
    static constexpr int32 CurrentVersion = 2;

    // Stays 0 here and is set right before writing. Unreal leaves out values that equal the class
    // default, so a default of CurrentVersion would make every old file look current.
    UPROPERTY()
    int32 Version = 0;

    // Counts up with every write; the file with the higher number is the newer one.
    UPROPERTY()
    int32 Writes = 0;

    UPROPERTY()
    int32 Wins = 0;

    // Version 1 kept whole seconds here. Leave old fields in, or their values are lost on loading.
    UPROPERTY()
    int32 BestSeconds = 0;

    // Since version 2. 0 means no win yet.
    UPROPERTY()
    int32 BestMilliseconds = 0;

    void AddWin(int32 Milliseconds);

    // Brings an older file up to date. False: made by a newer game, leave it alone.
    bool Upgrade();
};

UCLASS()
class EMBER_API UEmberSaveSubsystem : public UGameInstanceSubsystem
{
    GENERATED_BODY()

public:
    virtual void Initialize(FSubsystemCollectionBase& Collection) override;

    const UEmberSave& Get() const { return *Save; }
    void RecordWin(int32 Milliseconds);

    // Of two loaded files the newer usable one; null when neither is.
    static UEmberSave* Newer(UEmberSave* First, UEmberSave* Second);

private:
    void Write();
    void OnWritten(const FString& Slot, int32 User, bool bWorked);

    UPROPERTY()
    TObjectPtr<UEmberSave> Save;

    bool bIsWriting = false;
    bool bWriteAgain = false;
    bool bMayWrite = true;
};

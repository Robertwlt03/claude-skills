#include "Save/EmberSave.h"

#include "Kismet/GameplayStatics.h"

DEFINE_LOG_CATEGORY_STATIC(LogEmberSave, Log, All);

namespace
{
    constexpr int32 SaveUser = 0;

    // Two files in turn: a crash while writing can only damage the older one.
    FString SlotName(int32 Number)
    {
        return FString::Printf(TEXT("Ember_%d"), Number % 2);
    }

    UEmberSave* LoadSlot(int32 Number, bool& bOutIsNewerGame)
    {
        const FString Slot = SlotName(Number);
        if (!UGameplayStatics::DoesSaveGameExist(Slot, SaveUser))
        {
            return nullptr;
        }
        UEmberSave* Loaded = Cast<UEmberSave>(UGameplayStatics::LoadGameFromSlot(Slot, SaveUser));
        if (!Loaded)
        {
            UE_LOG(LogEmberSave, Warning, TEXT("%s cannot be read, using the other file"), *Slot);
            return nullptr;
        }
        bOutIsNewerGame |= !Loaded->Upgrade();
        return Loaded;
    }
}

void UEmberSave::AddWin(int32 Milliseconds)
{
    ++Wins;
    BestMilliseconds = BestMilliseconds == 0 ? Milliseconds
                                             : FMath::Min(BestMilliseconds, Milliseconds);
}

bool UEmberSave::Upgrade()
{
    if (Version > CurrentVersion)
    {
        return false;
    }
    if (Version < 2)
    {
        BestMilliseconds = BestSeconds * 1000;
        BestSeconds = 0;
    }
    Version = CurrentVersion;
    return true;
}

UEmberSave* UEmberSaveSubsystem::Newer(UEmberSave* First, UEmberSave* Second)
{
    if (!First || !Second)
    {
        return First ? First : Second;
    }
    return First->Writes >= Second->Writes ? First : Second;
}

void UEmberSaveSubsystem::Initialize(FSubsystemCollectionBase& Collection)
{
    Super::Initialize(Collection);
    bool bIsNewerGame = false;
    UEmberSave* First = LoadSlot(0, bIsNewerGame);
    UEmberSave* Second = LoadSlot(1, bIsNewerGame);
    Save = Newer(First, Second);
    if (!Save)
    {
        Save = NewObject<UEmberSave>(this);
    }
    bMayWrite = !bIsNewerGame;
    if (bIsNewerGame)
    {
        UE_LOG(LogEmberSave, Warning, TEXT("save made by a newer game, it will not be changed"));
    }
}

void UEmberSaveSubsystem::RecordWin(int32 Milliseconds)
{
    Save->AddWin(Milliseconds);
    Write();
}

void UEmberSaveSubsystem::Write()
{
    if (!bMayWrite)
    {
        return;
    }
    // Two writes at once can end in the wrong order.
    if (bIsWriting)
    {
        bWriteAgain = true;
        return;
    }
    bIsWriting = true;
    Save->Version = UEmberSave::CurrentVersion;
    ++Save->Writes;
    UGameplayStatics::AsyncSaveGameToSlot(Save, SlotName(Save->Writes), SaveUser,
        FAsyncSaveGameToSlotDelegate::CreateUObject(this, &UEmberSaveSubsystem::OnWritten));
}

void UEmberSaveSubsystem::OnWritten(const FString& Slot, int32, bool bWorked)
{
    bIsWriting = false;
    if (!bWorked)
    {
        UE_LOG(LogEmberSave, Error, TEXT("%s could not be written"), *Slot);
    }
    if (bWriteAgain)
    {
        bWriteAgain = false;
        Write();
    }
}

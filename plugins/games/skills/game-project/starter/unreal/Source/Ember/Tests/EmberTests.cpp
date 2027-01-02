#include "CoreMinimal.h"
#include "Kismet/GameplayStatics.h"
#include "Misc/AutomationTest.h"
#include "Save/EmberSave.h"
#include "Tests/RulesCases.h"

#if WITH_DEV_AUTOMATION_TESTS

namespace
{
    constexpr auto TestFlags = EAutomationTestFlags::EditorContext
        | EAutomationTestFlags::ProductFilter;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FEmberRulesTest, "Ember.Rules", TestFlags)
bool FEmberRulesTest::RunTest(const FString&)
{
    for (const EmberCases::FCase& Case : EmberCases::All)
    {
        TestTrue(ANSI_TO_TCHAR(Case.Name), Case.Holds());
    }
    return true;
}

// Through real bytes, because Unreal leaves out values that equal the class default.
IMPLEMENT_SIMPLE_AUTOMATION_TEST(FEmberSaveRoundTripTest, "Ember.Save.RoundTrip", TestFlags)
bool FEmberSaveRoundTripTest::RunTest(const FString&)
{
    UEmberSave* Written = NewObject<UEmberSave>();
    Written->Version = UEmberSave::CurrentVersion;
    Written->AddWin(61500);
    Written->AddWin(70000);
    TArray<uint8> Bytes;
    TestTrue(TEXT("written"), UGameplayStatics::SaveGameToMemory(Written, Bytes));
    const UEmberSave* Read = Cast<UEmberSave>(UGameplayStatics::LoadGameFromMemory(Bytes));
    if (!TestNotNull(TEXT("read back"), Read))
    {
        return false;
    }
    TestEqual(TEXT("version"), Read->Version, UEmberSave::CurrentVersion);
    TestEqual(TEXT("wins"), Read->Wins, 2);
    TestEqual(TEXT("best time"), Read->BestMilliseconds, 61500);
    TestEqual(TEXT("the class default stays 0"), GetDefault<UEmberSave>()->Version, 0);
    return true;
}

// Add a real file of every released version here later; an object made by today's code is no
// proof that a player's old file loads.
IMPLEMENT_SIMPLE_AUTOMATION_TEST(FEmberSaveUpgradeTest, "Ember.Save.Upgrade", TestFlags)
bool FEmberSaveUpgradeTest::RunTest(const FString&)
{
    UEmberSave* Old = NewObject<UEmberSave>();
    Old->Version = 1;
    Old->BestSeconds = 62;
    TestTrue(TEXT("old file is upgraded"), Old->Upgrade());
    TestEqual(TEXT("best time is kept"), Old->BestMilliseconds, 62000);
    TestTrue(TEXT("a second upgrade is fine"), Old->Upgrade());
    TestEqual(TEXT("and changes nothing"), Old->BestMilliseconds, 62000);

    UEmberSave* Future = NewObject<UEmberSave>();
    Future->Version = UEmberSave::CurrentVersion + 1;
    TestFalse(TEXT("newer file is left alone"), Future->Upgrade());

    Old->Writes = 3;
    Future->Writes = 4;
    TestTrue(TEXT("newer of two files"), UEmberSaveSubsystem::Newer(Old, Future) == Future);
    TestTrue(TEXT("one file missing"), UEmberSaveSubsystem::Newer(Old, nullptr) == Old);
    return true;
}

#endif

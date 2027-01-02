// The numbers people change, as text in Config/DefaultGame.ini and in Project Settings > Game.
#pragma once

#include "CoreMinimal.h"
#include "Engine/DeveloperSettings.h"
#include "Rules/EmberRules.h"
#include "EmberTuning.generated.h"

UCLASS(Config = Game, DefaultConfig)
class EMBER_API UEmberTuning : public UDeveloperSettings
{
    GENERATED_BODY()

public:
    virtual FName GetCategoryName() const override { return TEXT("Game"); }

    UPROPERTY(Config, EditAnywhere, Category = "Player", meta = (ClampMin = "1", Units = "cm/s"))
    double WalkSpeed = 620.0;

    UPROPERTY(Config, EditAnywhere, Category = "Warmth", meta = (ClampMin = "1", Units = "s"))
    double StartWarmth = 12.0;

    UPROPERTY(Config, EditAnywhere, Category = "Warmth", meta = (ClampMin = "0", Units = "s"))
    double WarmthPerEmber = 4.0;

    UPROPERTY(Config, EditAnywhere, Category = "Warmth", meta = (ClampMin = "1", Units = "s"))
    double MaxWarmth = 16.0;

    UPROPERTY(Config, EditAnywhere, Category = "Goal", meta = (ClampMin = "1"))
    int32 EmbersToWin = 10;

    Ember::FTuning ToRules() const
    {
        Ember::FTuning Numbers;
        Numbers.WalkSpeed = WalkSpeed;
        Numbers.StartWarmth = StartWarmth;
        Numbers.WarmthPerEmber = WarmthPerEmber;
        Numbers.MaxWarmth = MaxWarmth;
        Numbers.EmbersToWin = EmbersToWin;
        return Numbers;
    }
};

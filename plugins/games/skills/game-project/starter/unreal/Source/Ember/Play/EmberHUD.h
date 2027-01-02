// Draws the state of the rules from above, without a single asset. Replace it with a real scene;
// the rules stay as they are.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "EmberHUD.generated.h"

UCLASS()
class EMBER_API AEmberHUD : public AHUD
{
    GENERATED_BODY()

public:
    virtual void DrawHUD() override;
};

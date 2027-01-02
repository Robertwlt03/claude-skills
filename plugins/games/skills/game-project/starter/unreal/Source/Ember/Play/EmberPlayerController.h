// Turns keys and sticks into the named actions Move and Restart.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"
#include "EmberPlayerController.generated.h"

class AEmberGameMode;
class UInputAction;
class UInputMappingContext;
struct FInputActionValue;

UCLASS()
class EMBER_API AEmberPlayerController : public APlayerController
{
    GENERATED_BODY()

protected:
    virtual void SetupInputComponent() override;
    virtual void BeginPlay() override;
    virtual void PlayerTick(float DeltaTime) override;

private:
    void CreateActions();
    void AddMoveKey(const struct FKey& Key, bool bVertical, bool bNegative);
    void OnMove(const FInputActionValue& Value);
    void OnRestart();
    void PlayAlone();
    AEmberGameMode* Mode() const;

    UPROPERTY()
    TObjectPtr<UInputMappingContext> Context;

    UPROPERTY()
    TObjectPtr<UInputAction> MoveAction;

    UPROPERTY()
    TObjectPtr<UInputAction> RestartAction;

    bool bPlaysAlone = false;
};

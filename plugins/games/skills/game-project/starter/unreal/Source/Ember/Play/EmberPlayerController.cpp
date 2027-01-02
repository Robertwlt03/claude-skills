#include "Play/EmberPlayerController.h"

#include "Engine/LocalPlayer.h"
#include "Engine/World.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "InputAction.h"
#include "InputActionValue.h"
#include "InputMappingContext.h"
#include "InputModifiers.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"
#include "Play/EmberGameMode.h"

// Made in code so the starter needs no binary files. Turn them into assets, set in a Blueprint
// child, as soon as players may change their keys.
void AEmberPlayerController::CreateActions()
{
    Context = NewObject<UInputMappingContext>(this, TEXT("IMC_Play"));
    MoveAction = NewObject<UInputAction>(this, TEXT("IA_Move"));
    MoveAction->ValueType = EInputActionValueType::Axis2D;
    RestartAction = NewObject<UInputAction>(this, TEXT("IA_Restart"));

    AddMoveKey(EKeys::D, false, false);
    AddMoveKey(EKeys::A, false, true);
    AddMoveKey(EKeys::W, true, false);
    AddMoveKey(EKeys::S, true, true);
    AddMoveKey(EKeys::Right, false, false);
    AddMoveKey(EKeys::Left, false, true);
    AddMoveKey(EKeys::Up, true, false);
    AddMoveKey(EKeys::Down, true, true);

    FEnhancedActionKeyMapping& Stick = Context->MapKey(MoveAction, EKeys::Gamepad_Left2D);
    Stick.Modifiers.Add(NewObject<UInputModifierDeadZone>(Context));
    Context->MapKey(RestartAction, EKeys::R);
    Context->MapKey(RestartAction, EKeys::Gamepad_FaceButton_Top);
}

void AEmberPlayerController::AddMoveKey(const FKey& Key, bool bVertical, bool bNegative)
{
    FEnhancedActionKeyMapping& Mapping = Context->MapKey(MoveAction, Key);
    if (bVertical)
    {
        // A key only gives a value on X; this moves it to Y.
        Mapping.Modifiers.Add(NewObject<UInputModifierSwizzleAxis>(Context));
    }
    if (bNegative)
    {
        Mapping.Modifiers.Add(NewObject<UInputModifierNegate>(Context));
    }
}

void AEmberPlayerController::SetupInputComponent()
{
    Super::SetupInputComponent();
    CreateActions();
    UEnhancedInputComponent* Input = CastChecked<UEnhancedInputComponent>(InputComponent);
    Input->BindAction(MoveAction, ETriggerEvent::Triggered, this, &AEmberPlayerController::OnMove);
    // Completed brings the value back to zero; without it the player walks on by himself.
    Input->BindAction(MoveAction, ETriggerEvent::Completed, this, &AEmberPlayerController::OnMove);
    Input->BindAction(RestartAction, ETriggerEvent::Started, this,
        &AEmberPlayerController::OnRestart);
}

void AEmberPlayerController::BeginPlay()
{
    Super::BeginPlay();
    SetInputMode(FInputModeGameOnly());
    if (auto* Input = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(
        GetLocalPlayer()))
    {
        Input->AddMappingContext(Context, 0);
    }
#if !UE_BUILD_SHIPPING
    bPlaysAlone = FParse::Param(FCommandLine::Get(), TEXT("EmberPlaysAlone"));
#endif
}

void AEmberPlayerController::PlayerTick(float DeltaTime)
{
    if (bPlaysAlone)
    {
        PlayAlone();
    }
    Super::PlayerTick(DeltaTime);
}

// Walks to the ember through the same action a person uses, and quits after the first ending.
void AEmberPlayerController::PlayAlone()
{
    const AEmberGameMode* Current = Mode();
    auto* Input = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(GetLocalPlayer());
    if (!Current || !Input)
    {
        return;
    }
    const Ember::FState& State = Current->Rules().State();
    if (State.IsOver())
    {
        ConsoleCommand(TEXT("quit"));
        return;
    }
    const FVector2D Way(State.Ember.X - State.Player.X, State.Ember.Y - State.Player.Y);
    Input->InjectInputForAction(MoveAction, FInputActionValue(Way.GetSafeNormal()), {}, {});
}

void AEmberPlayerController::OnMove(const FInputActionValue& Value)
{
    if (AEmberGameMode* Current = Mode())
    {
        Current->SetMove(Value.Get<FVector2D>());
    }
}

void AEmberPlayerController::OnRestart()
{
    if (AEmberGameMode* Current = Mode())
    {
        Current->RestartGame();
    }
}

AEmberGameMode* AEmberPlayerController::Mode() const
{
    return GetWorld()->GetAuthGameMode<AEmberGameMode>();
}

#pragma once

class AGuard : public AActor
{
    UPROPERTY()
    TObjectPtr<AActor> Seen;

    UPROPERTY(EditAnywhere,
        Category = "Guard")
    UStaticMesh* Mesh = nullptr;

    AActor* Target = nullptr;
    TArray<AActor*> Friends;
    TWeakObjectPtr<AActor> Loose;
    UObject* Known; // unreal-check: allow lives as long as the engine

    AActor* FindTarget() const;
};

#include "Guard.h"

/* ConstructorHelpers in a comment
   is fine. */
AGuard::AGuard()
{
    static ConstructorHelpers::FObjectFinder<UStaticMesh> Found(TEXT("/Game/Guard/SM_Guard"));
    OnActorHit.AddDynamic(this, &AGuard::OnHit);
}

void AGuard::BeginPlay()
{
    OnActorHit.AddDynamic(this, &AGuard::OnHit);
    GetWorld();
#ifdef WITH_EDITOR
    Show(GetActorLabel());
#endif
#if WITH_EDITOR
    Show(GetActorLabel());
#else
    Show(GetActorLabel());
#endif
}

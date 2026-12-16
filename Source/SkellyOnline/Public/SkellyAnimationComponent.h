#pragma once
#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "SkellyAnimationComponent.generated.h"

UENUM(BlueprintType)
enum class ESkellyAnimState : uint8 {
  Idle,
  Walk,
  Run,
  Sprint,
  Strafe,
  AttackCombo,
  Dodge,
  Parry,
  MusicalCast,
  EtherealWaltz,
  GatherOrCraft,
  HitReact,
  Death
};

UCLASS(ClassGroup=(SkellyOnline), meta=(BlueprintSpawnableComponent))
class SKELLYONLINE_API USkellyAnimationComponent : public UActorComponent {
  GENERATED_BODY()

public:
  USkellyAnimationComponent();

  UPROPERTY(BlueprintReadOnly, Category="Skelly|Animation")
  ESkellyAnimState CurrentState = ESkellyAnimState::Idle;

  UPROPERTY(BlueprintReadOnly, Category="Skelly|Animation")
  float SpeedNormalized = 0.0f;

  UPROPERTY(BlueprintReadOnly, Category="Skelly|Animation")
  float StrafeAngleDeg = 0.0f;

  UPROPERTY(BlueprintReadOnly, Category="Skelly|Animation")
  float CloakWindSway = 0.15f;

  UPROPERTY(BlueprintReadOnly, Category="Skelly|Animation")
  float FootIKWeight = 1.0f;

  UPROPERTY(BlueprintReadOnly, Category="Skelly|Animation")
  int32 ActiveComboIndex = 0;

  UFUNCTION(BlueprintCallable, Category="Skelly|Animation")
  void UpdateLocomotion(const FVector& Velocity, const FRotator& ActorRotation, bool bSprinting, bool bGrounded);

  UFUNCTION(BlueprintCallable, Category="Skelly|Animation")
  void TriggerActionState(ESkellyAnimState ActionState, int32 ComboStep = 0);
};

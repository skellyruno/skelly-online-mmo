#include "SkellyAnimationComponent.h"

USkellyAnimationComponent::USkellyAnimationComponent() {
  PrimaryComponentTick.bCanEverTick = false;
}

void USkellyAnimationComponent::UpdateLocomotion(
    const FVector& Velocity,
    const FRotator& ActorRotation,
    bool bSprinting,
    bool bGrounded) {
  const float PlanarSpeed = FVector(Velocity.X, Velocity.Y, 0.0f).Size();
  SpeedNormalized = FMath::Clamp(PlanarSpeed / 650.0f, 0.0f, 1.0f);
  FootIKWeight = bGrounded ? FMath::Lerp(1.0f, 0.35f, SpeedNormalized) : 0.0f;
  CloakWindSway = FMath::Lerp(0.14f, 0.85f, SpeedNormalized);

  if (PlanarSpeed > 12.0f) {
    const FVector Forward = ActorRotation.Vector();
    const FVector Dir = FVector(Velocity.X, Velocity.Y, 0.0f).GetSafeNormal();
    const float Dot = FVector::DotProduct(Forward, Dir);
    const float CrossZ = FVector::CrossProduct(Forward, Dir).Z;
    StrafeAngleDeg = FMath::RadiansToDegrees(FMath::Atan2(CrossZ, Dot));
    CurrentState = bSprinting ? ESkellyAnimState::Sprint
                              : (SpeedNormalized > 0.45f ? ESkellyAnimState::Run : ESkellyAnimState::Walk);
  } else {
    StrafeAngleDeg = 0.0f;
    CurrentState = ESkellyAnimState::Idle;
  }
}

void USkellyAnimationComponent::TriggerActionState(ESkellyAnimState ActionState, int32 ComboStep) {
  CurrentState = ActionState;
  ActiveComboIndex = ComboStep;
}

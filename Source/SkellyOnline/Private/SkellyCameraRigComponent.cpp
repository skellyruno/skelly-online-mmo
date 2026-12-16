#include "SkellyCameraRigComponent.h"

USkellyCameraRigComponent::USkellyCameraRigComponent() {
  PrimaryComponentTick.bCanEverTick = false;
}

void USkellyCameraRigComponent::ApplyZoomDelta(float Delta) {
  TargetArmLength = FMath::Clamp(TargetArmLength + Delta * 28.0f, MinZoomLength, MaxZoomLength);
}

void USkellyCameraRigComponent::SetPreset(ESkellyCameraPreset Preset) {
  ActivePreset = Preset;
  if (Preset == ESkellyCameraPreset::CinematicGothic) {
    TargetArmLength = 320.0f;
    CinematicSocketOffset = FVector(0.0f, 62.0f, 72.0f);
  } else if (Preset == ESkellyCameraPreset::Follow) {
    TargetArmLength = 420.0f;
    CinematicSocketOffset = FVector(0.0f, 0.0f, 88.0f);
  } else {
    TargetArmLength = 680.0f;
    CinematicSocketOffset = FVector(0.0f, 0.0f, 165.0f);
  }
}

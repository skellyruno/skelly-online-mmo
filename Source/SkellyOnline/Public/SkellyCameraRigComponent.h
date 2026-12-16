#pragma once
#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "SkellyCameraRigComponent.generated.h"

UENUM(BlueprintType)
enum class ESkellyCameraPreset : uint8 {
  Follow,
  CinematicGothic,
  Overview
};

UCLASS(ClassGroup=(SkellyOnline), meta=(BlueprintSpawnableComponent))
class SKELLYONLINE_API USkellyCameraRigComponent : public UActorComponent {
  GENERATED_BODY()

public:
  USkellyCameraRigComponent();

  UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Skelly|Camera")
  ESkellyCameraPreset ActivePreset = ESkellyCameraPreset::CinematicGothic;

  UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Skelly|Camera")
  float TargetArmLength = 360.0f;

  UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Skelly|Camera")
  float MinZoomLength = 210.0f;

  UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Skelly|Camera")
  float MaxZoomLength = 720.0f;

  UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Skelly|Camera")
  FVector CinematicSocketOffset = FVector(0.0f, 58.0f, 74.0f);

  UFUNCTION(BlueprintCallable, Category="Skelly|Camera")
  void ApplyZoomDelta(float Delta);

  UFUNCTION(BlueprintCallable, Category="Skelly|Camera")
  void SetPreset(ESkellyCameraPreset Preset);
};

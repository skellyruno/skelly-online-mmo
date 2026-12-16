#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "CampaignSave.h"
#include "ScoreMix.h"
#include "ActionBuffer.h"
#include "ActionDungeon.h"
#include "ExpeditionCultivation.h"
#include "SkellyCampaignPawn.generated.h"

class UInstancedStaticMeshComponent;
class UStaticMeshComponent;
class USkeletalMeshComponent;
class UAnimSequence;
class USpringArmComponent;
class UCameraComponent;
class UPointLightComponent;
class UMaterialInterface;
class FSkellyZoneClient;
class FSkellyActionClient;
class UAudioComponent;

// Native standalone presentation of the same R2 campaign. Network zone is separate.
UCLASS()
class SKELLYONLINE_API ASkellyCampaignPawn : public APawn {
    GENERATED_BODY()
public:
    ASkellyCampaignPawn();
    virtual void BeginPlay() override;
    virtual void EndPlay(const EEndPlayReason::Type EndPlayReason) override;
    virtual void Tick(float DeltaSeconds) override;
    virtual void SetupPlayerInputComponent(UInputComponent* Input) override;
    const skelly::slice::Campaign& GetCampaign() const {return Session.campaign();}
    int32 GetLastResult()const{return LastResult;}
    const FSkellyZoneClient* GetZone() const {return Zone.Get();}
    bool IsOnlineMode() const {return bOnlineMode;}
    bool IsActionMode() const {return bActionMode;}
    bool IsActionDuo() const {return bActionDuo;}
    bool IsActionOnline() const {return bActionOnline;}
    bool IsExpedition() const {return bExpedition;}
    bool IsResonant() const {return bExpedition&&ActionRun.resonant();}
    skelly::CultivationState ExpeditionCultivation() const {return skelly::expeditionCultivation(ActionRun);}
    unsigned ExpeditionGuardsDefeated() const {return ActionRun.guardsDefeated();}
    bool ActionReady() const;
    FString ActionStatus() const;
    skelly::action::Hero ActionHero(unsigned I) const;
    skelly::action::Boss ActionBoss() const;
    bool ActionVictory() const;
    bool ActionDefeated() const;
    unsigned ActionWaltzes() const;
    int ActionWarningRadius() const;
private:
    UPROPERTY() TObjectPtr<USceneComponent> Pivot;
    UPROPERTY() TObjectPtr<USceneComponent> VisualRoot;
    UPROPERTY() TObjectPtr<UStaticMeshComponent> Body;
    UPROPERTY() TObjectPtr<UStaticMeshComponent> Head;
    UPROPERTY() TObjectPtr<USkeletalMeshComponent> Rig;
    UPROPERTY() TArray<TObjectPtr<UAnimSequence>> RigClips;
    int32 ActiveRigClip=-1;
    bool bRigReady=false;
    UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> Companion;
    UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> Columns;
    UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> Portals;
    bool bCustomRelics=false;
    void LoadGeometry();
    void Decorate();
    void AnimateVisual(float Delta);
    float Stride=0;
    UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> Floor;
    UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> Walls;
    UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> Relics;
    UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> Guardian;
    UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> Warning;
    UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> Keeper;
    UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> WardenHeads;
    UPROPERTY() TObjectPtr<USpringArmComponent> Arm;
    UPROPERTY() TObjectPtr<UCameraComponent> Camera;
    UPROPERTY() TObjectPtr<UPointLightComponent> Light;
    UPROPERTY() TArray<TObjectPtr<UPointLightComponent>> ExpeditionLights;
    UPROPERTY() TObjectPtr<UMaterialInterface> BaseMaterial;
    skelly::slice::CampaignSave Session;
    int32 SaveSlot=-1;
    std::size_t LastSavedCount=0;
    bool bSmokeMode=false;
    bool bOnlineMode=false;
    bool bActionMode=false, bActionDuo=false, bActionOnline=false, bActionSceneReady=false, bExpedition=false;
    TSharedPtr<FSkellyActionClient> ActionClient;
    int32 ShownActionTick=-1;
    void TickActionOnline(float Delta);
    skelly::action::Dungeon ActionRun;
    std::array<skelly::action::Input,2> ActionInputs{};
    TArray<unsigned> ActionNotes;
    std::array<bool,2> ActionStrikeQueued{};
    double ActionAccumulator=0;
    void RefreshAction(bool Rebuild);
    void TickAction(float Delta);
    void Waltz(); void PartnerStrike(); void PartnerInteract(); void PartnerDodge(); void PartnerWaltz();
    TSharedPtr<FSkellyZoneClient> Zone;
    double NextPoll=0;
    int32 ShownOnlineTick=-1;
    void RefreshOnline();
    UPROPERTY() TArray<TObjectPtr<UAudioComponent>> ScoreLayers;
    skelly::audio::ScoreMix Score;
    void StartScore();
    void UpdateScore(float Delta);
    void LoadCheckpoint();
    void SaveCheckpoint();
    int32 ShownChapter=-1, LastResult=0;
    FVector Destination=FVector::ZeroVector;
    double NextAction=0;
    skelly::input::Buffer InputBuffer;
    void Refresh(bool Snap);
    void Act(skelly::slice::Action A,int Note=0);
    void North(); void South(); void West(); void East(); void Interact(); void Pulse(); void Dodge(); void Rest(); void Return(); void Wait();
    void N0();void N1();void N2();void N3();void N4();void N5();void N6();void N7();void N8();void N9();void N10();void N11();
};
UCLASS()
class SKELLYONLINE_API ASkellyCampaignHUD : public AHUD {
    GENERATED_BODY()
public: virtual void DrawHUD() override;
};
UCLASS()
class SKELLYONLINE_API ASkellyCampaignMode : public AGameModeBase {
    GENERATED_BODY()
public: ASkellyCampaignMode(); virtual void BeginPlay() override;
};

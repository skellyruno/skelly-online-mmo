#include "SkellyCampaignPawn.h"
#include "CampaignSmoke.h"
#include "ActionLayoutIO.h"
#include "ActionDungeonSmoke.h"
#include "ExpeditionSmoke.h"
#include "SkellyZoneClient.h"
#include "SkellyActionClient.h"
#include "Components/AudioComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Sound/SoundWave.h"
#include "HAL/FileManager.h"
#include "HAL/PlatformMisc.h"
#include "Misc/CommandLine.h"
#include "Misc/FileHelper.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"
#include "Camera/CameraComponent.h"
#include "Components/InputComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Engine/SkeletalMesh.h"
#include "Animation/AnimSequence.h"
#include "Containers/StringConv.h"
#include "Components/DirectionalLightComponent.h"
#include "Engine/Canvas.h"
#include "Engine/StaticMesh.h"
#include "Engine/DirectionalLight.h"
#include "Engine/Engine.h"
#include "Engine/World.h"
#include "GameFramework/SpringArmComponent.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "UObject/ConstructorHelpers.h"
using namespace skelly::slice;
namespace {
constexpr double Cell=200.0;
FVector At(Point P,double Z=0){return FVector(P.x*Cell,P.y*Cell,Z);}
FTransform Shape(Point P,double Z,FVector Scale){return FTransform(FRotator::ZeroRotator,At(P,Z),Scale);}
void Colour(UPrimitiveComponent* C,UMaterialInterface* M,FLinearColor Value){
    if(M){auto* D=UMaterialInstanceDynamic::Create(M,C);D->SetVectorParameterValue(TEXT("Color"),Value);C->SetMaterial(0,D);}
}
}
ASkellyCampaignPawn::ASkellyCampaignPawn(){
    PrimaryActorTick.bCanEverTick=true;
    Pivot=CreateDefaultSubobject<USceneComponent>(TEXT("Pivot"));SetRootComponent(Pivot);
    VisualRoot=CreateDefaultSubobject<USceneComponent>(TEXT("VisualRoot"));VisualRoot->SetupAttachment(Pivot);
    static ConstructorHelpers::FObjectFinder<UStaticMesh> Cube(TEXT("/Engine/BasicShapes/Cube.Cube"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> Sphere(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
    static ConstructorHelpers::FObjectFinder<UMaterialInterface> Mat(TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));BaseMaterial=Mat.Object;
    Body=CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Body"));Body->SetupAttachment(VisualRoot);Body->SetStaticMesh(Cube.Object);Body->SetRelativeLocation(FVector(0,0,65));Body->SetRelativeScale3D(FVector(.48,.38,1.05));Body->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Head=CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Head"));Head->SetupAttachment(VisualRoot);Head->SetStaticMesh(Sphere.Object);Head->SetRelativeLocation(FVector(0,0,143));Head->SetRelativeScale3D(FVector(.48,.48,.51));Head->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Rig=CreateDefaultSubobject<USkeletalMeshComponent>(TEXT("Rig"));Rig->SetupAttachment(VisualRoot);Rig->SetCollisionEnabled(ECollisionEnabled::NoCollision);Rig->SetVisibility(false);
    auto Make=[&](const TCHAR* Name,UStaticMesh* Mesh){auto* C=CreateDefaultSubobject<UInstancedStaticMeshComponent>(FName(Name));C->SetupAttachment(Pivot);C->SetAbsolute(true,true,true);C->SetStaticMesh(Mesh);C->SetMobility(EComponentMobility::Movable);C->SetCollisionEnabled(ECollisionEnabled::NoCollision);return C;};
    Floor=Make(TEXT("Floor"),Cube.Object);Walls=Make(TEXT("Walls"),Cube.Object);Relics=Make(TEXT("Relics"),Sphere.Object);Guardian=Make(TEXT("Guardian"),Sphere.Object);Warning=Make(TEXT("Warning"),Cube.Object);Keeper=Make(TEXT("Keeper"),Sphere.Object);WardenHeads=Make(TEXT("WardenHeads"),Sphere.Object);Companion=Make(TEXT("Companion"),Sphere.Object);Columns=Make(TEXT("Columns"),nullptr);Portals=Make(TEXT("Portals"),nullptr);
    Arm=CreateDefaultSubobject<USpringArmComponent>(TEXT("Arm"));Arm->SetupAttachment(Pivot);Arm->TargetArmLength=680;Arm->SetRelativeLocation(FVector(0,0,100));Arm->SetRelativeRotation(FRotator(-46,-90,0));Arm->bDoCollisionTest=false;Arm->bEnableCameraLag=true;Arm->CameraLagSpeed=12;
    Camera=CreateDefaultSubobject<UCameraComponent>(TEXT("Camera"));Camera->SetupAttachment(Arm,USpringArmComponent::SocketName);Camera->FieldOfView=76;
    Light=CreateDefaultSubobject<UPointLightComponent>(TEXT("Lantern"));Light->SetupAttachment(Pivot);Light->SetRelativeLocation(FVector(0,0,220));Light->SetIntensity(3500);Light->SetAttenuationRadius(900);Light->SetLightColor(FLinearColor(.35,.85,.62));
}
namespace {
FString CheckpointPath(int32 Slot){return FPaths::Combine(FPaths::ProjectSavedDir(),TEXT("Awakening"),FString::Printf(TEXT("slot%d.sav"),Slot));}
bool ReadCheckpoint(int32 Slot,CampaignSave& Out){
    const FString Path=CheckpointPath(Slot);const int64 Size=IFileManager::Get().FileSize(*Path);
    if(Size<16||Size>static_cast<int64>(CampaignSave::max_bytes))return false;
    TArray<uint8> Bytes;if(!FFileHelper::LoadFileToArray(Bytes,*Path))return false;
    return Out.load(Bytes.GetData(),static_cast<std::size_t>(Bytes.Num()));
}
}
void ASkellyCampaignPawn::LoadCheckpoint(){
    CampaignSave A,B;const bool ValidA=ReadCheckpoint(0,A),ValidB=ReadCheckpoint(1,B);
    if(ValidA&&(!ValidB||A.count()>=B.count())){Session=std::move(A);SaveSlot=0;}
    else if(ValidB){Session=std::move(B);SaveSlot=1;}
    LastSavedCount=Session.count();
}
void ASkellyCampaignPawn::SaveCheckpoint(){
    if(bSmokeMode||bOnlineMode||bActionMode||!GetWorld()||GetNetMode()!=NM_Standalone||Session.count()==LastSavedCount)return;
    const int32 Next=SaveSlot==0?1:0;const FString Path=CheckpointPath(Next);
    IFileManager::Get().MakeDirectory(*FPaths::GetPath(Path),true);
    const auto Encoded=Session.save();TArray<uint8> Bytes;Bytes.Append(Encoded.data(),static_cast<int32>(Encoded.size()));
    // Keep the last verified slot untouched; a partial write only damages the inactive slot.
    TArray<uint8> Readback;
    if(FFileHelper::SaveArrayToFile(MakeArrayView(Bytes),*Path)&&FFileHelper::LoadFileToArray(Readback,*Path)&&Readback==Bytes){SaveSlot=Next;LastSavedCount=Session.count();}
    else UE_LOG(LogTemp,Warning,TEXT("SKELLY_CHECKPOINT_WRITE_FAILED; previous slot retained"));
}
void ASkellyCampaignPawn::EndPlay(const EEndPlayReason::Type Reason){if(Zone)Zone->Stop();if(ActionClient)ActionClient->Stop();for(const auto& Layer:ScoreLayers)if(Layer)Layer->Stop();SaveCheckpoint();Super::EndPlay(Reason);}
void ASkellyCampaignPawn::BeginPlay(){
    Super::BeginPlay();
    const bool bActionSmoke=FParse::Param(FCommandLine::Get(),TEXT("SkellyActionSmoke"));
    const bool bExpeditionSmoke=FParse::Param(FCommandLine::Get(),TEXT("SkellyExpeditionSmoke"));
    bSmokeMode=bExpeditionSmoke||bActionSmoke||FParse::Param(FCommandLine::Get(),TEXT("SkellySmoke"));
    if(bExpeditionSmoke&&GetNetMode()==NM_Standalone){
        const auto Result=skelly::action::runExpeditionSmoke();
        if(Result.success)UE_LOG(LogTemp,Display,TEXT("SKELLY_NATIVE_EXPEDITION_SMOKE_PASS guards=3 phases=3"));
        else UE_LOG(LogTemp,Error,TEXT("SKELLY_NATIVE_EXPEDITION_SMOKE_FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Result.success?0:1);return;
    }
    if(bActionSmoke&&GetNetMode()==NM_Standalone){
        const auto Result=skelly::action::runSmoke();
        if(Result.success)UE_LOG(LogTemp,Display,TEXT("SKELLY_NATIVE_ACTION_SMOKE_PASS phases=3 waltzes=1 rewards=2"));
        else UE_LOG(LogTemp,Error,TEXT("SKELLY_NATIVE_ACTION_SMOKE_FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Result.success?0:1);return;
    }
    if(bSmokeMode&&GetNetMode()==NM_Standalone){
        CampaignSave Test;const auto Result=run_campaign_smoke(Test);const auto Encoded=Test.save();CampaignSave Replay;
        bool AssetsReady=true;
        for(const TCHAR* Name:{TEXT("Explore"),TEXT("Combat"),TEXT("Ritual")}){const FString Path=FString::Printf(TEXT("/Game/Generated/Awakening/Audio/%s.%s"),Name,Name);if(!LoadObject<USoundWave>(nullptr,*Path))AssetsReady=false;}
        for(const TCHAR* Name:{TEXT("Column"),TEXT("Portal"),TEXT("Shrine"),TEXT("Hood"),TEXT("Mantle")}){const FString Path=FString::Printf(TEXT("/Game/Generated/Awakening/Geometry/%s.%s"),Name,Name);if(!LoadObject<UStaticMesh>(nullptr,*Path))AssetsReady=false;}
        if(FParse::Param(FCommandLine::Get(),TEXT("SkellyRequireRig"))){
            auto* Mesh=LoadObject<USkeletalMesh>(nullptr,TEXT("/Game/Generated/Awakening/Character/Returned.Returned"));
            if(!Mesh||!Mesh->GetSkeleton())AssetsReady=false;
            else for(const TCHAR* Clip:{TEXT("Idle"),TEXT("Walk"),TEXT("Run"),TEXT("Cast"),TEXT("Dodge"),TEXT("Hit")}){
                const FString Path=FString::Printf(TEXT("/Game/Generated/Awakening/Character/%s.%s"),Clip,Clip);
                auto* Anim=LoadObject<UAnimSequence>(nullptr,*Path);if(!Anim||Anim->GetSkeleton()!=Mesh->GetSkeleton())AssetsReady=false;
            }
        }
        const bool Success=AssetsReady&&Result.success&&Replay.load(Encoded.data(),Encoded.size())&&Replay.campaign().finished()&&Replay.campaign().xp()==450&&Replay.campaign().relics()==3;
        if(Success)UE_LOG(LogTemp,Display,TEXT("SKELLY_NATIVE_CAMPAIGN_SMOKE_PASS chapters=3 xp=450 relics=3"));
        else UE_LOG(LogTemp,Error,TEXT("SKELLY_NATIVE_CAMPAIGN_SMOKE_FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Success?0:1);return;
    }
    // Explicit mode switch; never silently fall back to offline progression on a connection failure.
    bActionOnline=FParse::Param(FCommandLine::Get(),TEXT("SkellyActionOnline"));
    bOnlineMode=!bActionOnline&&FParse::Param(FCommandLine::Get(),TEXT("SkellyOnline"));
    bActionDuo=!bActionOnline&&!bOnlineMode&&GetNetMode()==NM_Standalone&&FParse::Param(FCommandLine::Get(),TEXT("SkellyActionDuo"));
    bExpedition=!bOnlineMode&&!bActionOnline&&GetNetMode()==NM_Standalone&&FParse::Param(FCommandLine::Get(),TEXT("SkellyExpedition"));
    bActionMode=!bOnlineMode&&GetNetMode()==NM_Standalone&&(bExpedition||bActionOnline||bActionDuo||FParse::Param(FCommandLine::Get(),TEXT("SkellyAction")));
    if(bActionMode){
        auto Map=bExpedition?skelly::action::expeditionLayout():skelly::action::defaultLayout();FString MapPath;
        if(!bExpedition&&!bActionOnline&&FParse::Value(FCommandLine::Get(),TEXT("SkellyActionMap="),MapPath)){
            FString Text;const auto Bytes=IFileManager::Get().FileSize(*MapPath);
            bool Valid=false;if(Bytes>0&&Bytes<=20000&&FFileHelper::LoadFileToString(Text,*MapPath)){
                const FTCHARToUTF8 Utf(*Text);Valid=skelly::action::readLayout(std::string_view(Utf.Get(),static_cast<std::size_t>(Utf.Length())),Map);}
            if(!Valid){UE_LOG(LogTemp,Error,TEXT("SKELLY_ACTION_MAP_INVALID"));FPlatformMisc::RequestExitWithStatus(false,1);return;}
        }
        ActionRun=skelly::action::Dungeon(Map,(bActionDuo||bActionOnline)?2u:1u,bExpedition,bExpedition&&FParse::Param(FCommandLine::Get(),TEXT("SkellyResonant")));
        if(bActionOnline){int32 Port=8788;FParse::Value(FCommandLine::Get(),TEXT("SkellyPort="),Port);ActionClient=MakeShared<FSkellyActionClient>();if(!ActionClient->Configure(Port,FPlatformMisc::GetEnvironmentVariable(TEXT("SKELLY_ACTION_TOKEN"))))ActionClient.Reset();}
    }
    if(bOnlineMode){int32 Port=8787;FParse::Value(FCommandLine::Get(),TEXT("SkellyPort="),Port);
        Zone=MakeShared<FSkellyZoneClient>();
        if(!Zone->Configure(Port,FPlatformMisc::GetEnvironmentVariable(TEXT("SKELLY_ZONE_TOKEN"))))Zone.Reset();
    }else if(!bActionMode&&GetNetMode()==NM_Standalone)LoadCheckpoint();
    LoadGeometry();
    Colour(Body,BaseMaterial,FLinearColor(.09,.12,.13));Colour(Head,BaseMaterial,FLinearColor(.68,.68,.58));Colour(Floor,BaseMaterial,FLinearColor(.10,.15,.13));Colour(Walls,BaseMaterial,FLinearColor(.23,.25,.24));Colour(Relics,BaseMaterial,FLinearColor(.1,1,.35));Colour(Guardian,BaseMaterial,FLinearColor(.75,.17,.13));Colour(Warning,BaseMaterial,FLinearColor(1,.35,.05));Colour(Keeper,BaseMaterial,FLinearColor(.65,.52,.24));Colour(WardenHeads,BaseMaterial,FLinearColor(.54,.48,.38));Colour(Companion,BaseMaterial,FLinearColor(.34,.60,.95));Colour(Columns,BaseMaterial,FLinearColor(.16,.19,.18));Colour(Portals,BaseMaterial,FLinearColor(.21,.24,.23));
    for(auto* C:{Floor.Get(),Walls.Get(),Relics.Get(),Guardian.Get(),Warning.Get(),Keeper.Get(),WardenHeads.Get(),Companion.Get(),Columns.Get(),Portals.Get()})C->SetWorldTransform(FTransform::Identity);
    if(bExpedition){
        Colour(Floor,BaseMaterial,FLinearColor(.13,.15,.17));Colour(Walls,BaseMaterial,FLinearColor(.18,.22,.24));Colour(Keeper,BaseMaterial,FLinearColor(.35,.18,.13));
        if(auto* M=LoadObject<UStaticMesh>(nullptr,TEXT("/Game/Generated/Awakening/Geometry/Mantle.Mantle")))Keeper->SetStaticMesh(M);
        if(auto* M=LoadObject<UStaticMesh>(nullptr,TEXT("/Game/Generated/Awakening/Geometry/Hood.Hood")))WardenHeads->SetStaticMesh(M);
        const auto& Map=ActionRun.layout();
        const std::array<skelly::action::Vec,5> Sites{{Map.spawn,Map.objectives[0],Map.objectives[1],Map.objectives[2],Map.guardian}};
        for(const auto Site:Sites){auto* Lamp=NewObject<UPointLightComponent>(this);AddInstanceComponent(Lamp);Lamp->SetupAttachment(Pivot);Lamp->SetAbsolute(true,true,true);Lamp->SetMobility(EComponentMobility::Movable);Lamp->SetIntensity(9000.f);Lamp->SetAttenuationRadius(750.f);Lamp->SetLightColor(Site.x<10?FLinearColor(.28,.9,.55):Site.x<20?FLinearColor(.52,.56,1.):FLinearColor(1.,.66,.25));Lamp->RegisterComponent();Lamp->SetWorldLocation(FVector(Site.x*Cell,Site.y*Cell,220));ExpeditionLights.Add(Lamp);}
    }
    if(bOnlineMode){if(Zone)Zone->Poll();}
    else if(bActionMode){Warning->SetStaticMesh(Guardian->GetStaticMesh());if(bActionOnline){if(ActionClient)ActionClient->Poll();}else RefreshAction(true);}
    else Refresh(true);
    StartScore();
}
void ASkellyCampaignPawn::Refresh(bool Snap){
    const auto& W=Session.campaign().world();const auto& P=W.player(0);
    if(ShownChapter!=int32(Session.campaign().chapter())){
        ShownChapter=int32(Session.campaign().chapter());Floor->ClearInstances();Walls->ClearInstances();Keeper->ClearInstances();
        for(int Y=0;Y<9;++Y)for(int X=0;X<13;++X){Point Pt{X,Y};Floor->AddInstance(Shape(Pt,-22,FVector(1.94,1.94,.4)),true);if(!W.walkable(Pt))Walls->AddInstance(Shape(Pt,90,FVector(1.85,1.85,2.2)),true);}
        Keeper->AddInstance(Shape(keeper,95,FVector(.75,.75,1.9)),true);Decorate();Snap=true;
    }
    Relics->ClearInstances();Guardian->ClearInstances();Warning->ClearInstances();
    for(unsigned I=0;I<3;++I)if(!(P.collected&(1u<<I)))Relics->AddInstance(Shape(W.marker(I),bCustomRelics?0:65,bCustomRelics?FVector(.65):FVector(.5,.5,.75)),true);
    if(W.enemy_hp()>0)Guardian->AddInstance(Shape(W.enemy(),90,FVector(1.0,1.0,1.8)),true);
    if(W.target()>=0)Warning->AddInstance(Shape(W.strike(),3,FVector(1.8,1.8,.06)),true);
    Destination=At(P.pos);if(Snap)SetActorLocation(Destination);
}
bool ASkellyCampaignPawn::ActionReady() const{return !bActionOnline||(ActionClient&&ActionClient->View().ready());}
FString ASkellyCampaignPawn::ActionStatus() const{return ActionClient?ActionClient->Status():TEXT("Missing or invalid action token / port");}
skelly::action::Hero ASkellyCampaignPawn::ActionHero(unsigned I) const{if(bActionOnline&&ActionReady()){const auto& S=ActionClient->View().state();return S.hero(I==0?unsigned(S.self):unsigned(1-S.self));}return ActionRun.hero(I);}
skelly::action::Boss ASkellyCampaignPawn::ActionBoss() const{return bActionOnline&&ActionReady()?ActionClient->View().state().boss():ActionRun.boss();}
bool ASkellyCampaignPawn::ActionVictory() const{return bActionOnline?ActionReady()&&ActionClient->View().state().victory():ActionRun.victory();}
bool ASkellyCampaignPawn::ActionDefeated() const{return bActionOnline?ActionReady()&&ActionClient->View().state().defeated():ActionRun.defeated();}
unsigned ASkellyCampaignPawn::ActionWaltzes() const{return bActionOnline&&ActionReady()?unsigned(ActionClient->View().state().values[3]):ActionRun.waltzes();}
int ASkellyCampaignPawn::ActionWarningRadius() const{return bActionOnline&&ActionReady()?ActionClient->View().state().values[4]:ActionRun.warningRadius();}
void ASkellyCampaignPawn::RefreshAction(bool Rebuild){
    const auto& Map=ActionRun.layout();const auto Hero=ActionHero(0);const auto Boss=ActionBoss();
    auto Position=[](skelly::action::Vec V,double Z=0){return FVector(V.x,V.y,Z);};
    if(Rebuild){Floor->ClearInstances();Walls->ClearInstances();Keeper->ClearInstances();Columns->ClearInstances();Portals->ClearInstances();
        for(int Y=0;Y<Map.height;++Y)for(int X=0;X<Map.width;++X){Point P{X,Y};
            if(Map.open(X,Y))Floor->AddInstance(Shape(P,-22,FVector(2,2,.4)),true);
            else Walls->AddInstance(Shape(P,90,FVector(2,2,2.2)),true);
        }
        if(bExpedition){
            if(Portals->GetStaticMesh())for(int X:{10,20})Portals->AddInstance(FTransform(FRotator(0,90,0),At({X,11}),FVector(1.3)),true);
            if(Columns->GetStaticMesh())for(int X:{8,12,18,22,25,29})for(int Y:{2,20})Columns->AddInstance(Shape({X,Y},0,FVector(1.4)),true);
        }
    }
    Relics->ClearInstances();Guardian->ClearInstances();Warning->ClearInstances();Companion->ClearInstances();
    if(bExpedition){Keeper->ClearInstances();WardenHeads->ClearInstances();
        for(const auto& G:ActionRun.guards())if(G.hp>0){
            const double S=1.+double(G.maxHP-72)/160.;
            Keeper->AddInstance(FTransform(FRotator::ZeroRotator,Position(G.pos,65*S),FVector(S)),true);
            WardenHeads->AddInstance(FTransform(FRotator::ZeroRotator,Position(G.pos,143*S),FVector(.85*S)),true);
            if(G.state==skelly::action::GuardState::windup){const double D=2.*G.range/100.;Warning->AddInstance(FTransform(FRotator::ZeroRotator,Position(G.warning,8),FVector(D,D,.08)),true);}
        }
    }
    for(unsigned I=0;I<3;++I){const bool First=(Hero.shards&(1u<<I))!=0;const bool Second=(!bActionDuo&&!bActionOnline)||(ActionHero(1).shards&(1u<<I))!=0;
        if(!First||!Second)Relics->AddInstance(FTransform(FRotator::ZeroRotator,Position(skelly::action::centre(Map.objectives[I]),bCustomRelics?0:65),bCustomRelics?FVector(.65):FVector(.5,.5,.75)),true);}
    if(Boss.hp>0)Guardian->AddInstance(FTransform(FRotator::ZeroRotator,Position(Boss.pos,95),FVector(1.1,1.1,1.8)),true);
    if(Boss.telegraph){const double Diameter=2.*ActionWarningRadius()/100.;Warning->AddInstance(FTransform(FRotator::ZeroRotator,Position(Boss.warning,8),FVector(Diameter,Diameter,.12)),true);}
    if(bActionDuo||bActionOnline)Companion->AddInstance(FTransform(FRotator::ZeroRotator,Position(ActionHero(1).pos,85),FVector(.48,.48,1.55)),true);
    Destination=Position(Hero.pos);if(Rebuild)SetActorLocation(Destination);
}
void ASkellyCampaignPawn::TickActionOnline(float Delta){
    (void)Delta;if(!ActionClient)return;
    const auto& View=ActionClient->View();
    if(View.ready()&&ShownActionTick!=View.state().tick()){ShownActionTick=View.state().tick();RefreshAction(!bActionSceneReady);bActionSceneReady=true;}
    if(View.busy())return;
    const double Now=GetWorld()->GetTimeSeconds();if(Now<NextPoll)return;
    if(View.needsSync()){ActionInputs={};ActionStrikeQueued={};ActionClient->Poll();NextPoll=Now+.25;return;}
    if(!View.ready()||View.state().victory()||View.state().defeated()){NextPoll=Now+.25;return;}
    NextPoll=Now+.02;
    if(View.state().accepted!=View.state().applied){ActionClient->Poll();return;}
    auto* PC=Cast<APlayerController>(GetController());if(!PC){ActionClient->Poll();return;}
    auto Key=[&](const FKey& K){return PC->IsInputKeyDown(K);};auto& P=ActionInputs[0];
    P.x=int(Key(EKeys::D)||Key(EKeys::Right))-int(Key(EKeys::A)||Key(EKeys::Left));P.y=int(Key(EKeys::S)||Key(EKeys::Down))-int(Key(EKeys::W)||Key(EKeys::Up));P.strike=Key(EKeys::F)||ActionStrikeQueued[0];
    if(P.x||P.y||P.strike||P.dodge||P.interact||P.waltz){if(ActionClient->Input(P)){P={};ActionStrikeQueued[0]=false;}}
    else {ActionClient->Poll();NextPoll=Now+.05;}
}
void ASkellyCampaignPawn::TickAction(float Delta){
    if(bActionOnline){TickActionOnline(Delta);return;}
    if(ActionRun.victory()||ActionRun.defeated()){ActionAccumulator=0;return;}
    auto* PC=Cast<APlayerController>(GetController());if(!PC)return;
    auto Key=[&](const FKey& K){return PC->IsInputKeyDown(K);};
    auto& P=ActionInputs[0];P.x=int(Key(EKeys::D)||Key(EKeys::Right))-int(Key(EKeys::A)||Key(EKeys::Left));P.y=int(Key(EKeys::S)||Key(EKeys::Down))-int(Key(EKeys::W)||Key(EKeys::Up));const bool FirstHeld=Key(EKeys::F);P.strike=FirstHeld||ActionStrikeQueued[0];
    if(bActionDuo){auto& Q=ActionInputs[1];Q.x=int(Key(EKeys::L))-int(Key(EKeys::J));Q.y=int(Key(EKeys::K))-int(Key(EKeys::I));Q.strike=Key(EKeys::U)||ActionStrikeQueued[1];}
    ActionAccumulator+=FMath::Clamp(double(Delta),0.,.25);bool Changed=false;
    while(ActionAccumulator>=.05){ActionAccumulator-=.05;if(ActionNotes.Num()>0){ActionInputs[0].note=ActionNotes[0];ActionNotes.RemoveAt(0);}ActionRun.step(ActionInputs);Changed=true;for(auto& In:ActionInputs){In.dodge=false;In.interact=false;In.waltz=false;In.note=0;}ActionStrikeQueued={};ActionInputs[0].strike=FirstHeld;ActionInputs[1].strike=bActionDuo&&Key(EKeys::U);}
    if(Changed)RefreshAction(false);
}
void ASkellyCampaignPawn::Waltz(){if(bActionMode)ActionInputs[0].waltz=true;}
void ASkellyCampaignPawn::PartnerStrike(){if(bActionDuo)ActionStrikeQueued[1]=true;}
void ASkellyCampaignPawn::PartnerInteract(){if(bActionDuo)ActionInputs[1].interact=true;}
void ASkellyCampaignPawn::PartnerDodge(){if(bActionDuo)ActionInputs[1].dodge=true;}
void ASkellyCampaignPawn::PartnerWaltz(){if(bActionDuo)ActionInputs[1].waltz=true;}
void ASkellyCampaignPawn::RefreshOnline(){
    if(!Zone||!Zone->View().ready())return;
    const auto& S=Zone->View().state();const auto& P=S.actors[S.self];const auto& Other=S.actors[1-S.self];
    if(ShownOnlineTick==S.tick)return;
    ShownOnlineTick=S.tick;bool Snap=ShownChapter!=S.chapter;
    if(Snap){ShownChapter=S.chapter;Floor->ClearInstances();Walls->ClearInstances();Keeper->ClearInstances();
        for(int Y=0;Y<9;++Y)for(int X=0;X<13;++X){Point Pt{X,Y};Floor->AddInstance(Shape(Pt,-22,FVector(1.94,1.94,.4)),true);if(!S.walkable(Pt))Walls->AddInstance(Shape(Pt,90,FVector(1.85,1.85,2.2)),true);}
        Keeper->AddInstance(Shape(keeper,95,FVector(.75,.75,1.9)),true);Decorate();
    }
    Relics->ClearInstances();Guardian->ClearInstances();Warning->ClearInstances();Companion->ClearInstances();
    for(unsigned I=0;I<3;++I)if(!(P.shards&(1u<<I)))Relics->AddInstance(Shape(S.markers[I],bCustomRelics?0:65,bCustomRelics?FVector(.65):FVector(.5,.5,.75)),true);
    if(S.enemyHp>0)Guardian->AddInstance(Shape(S.enemy,90,FVector(1,1,1.8)),true);
    if(S.target>=0)Warning->AddInstance(Shape(S.strike,3,FVector(1.8,1.8,.06)),true);
    Companion->AddInstance(Shape(Other.pos,85,FVector(.48,.48,1.55)),true);
    Destination=At(P.pos);if(Snap||FVector::DistSquared(Destination,GetActorLocation())>Cell*Cell*4)SetActorLocation(Destination);
    if(S.result>=0)LastResult=S.result;
}
void ASkellyCampaignPawn::LoadGeometry(){
    auto Load=[](const TCHAR* Name){const FString Path=FString::Printf(TEXT("/Game/Generated/Awakening/Geometry/%s.%s"),Name,Name);return LoadObject<UStaticMesh>(nullptr,*Path);};
    if(auto* M=Load(TEXT("Mantle"))){Body->SetStaticMesh(M);Body->SetRelativeScale3D(FVector(1));Body->SetRelativeLocation(FVector(0,0,65));}
    if(auto* M=Load(TEXT("Hood"))){Head->SetStaticMesh(M);Head->SetRelativeScale3D(FVector(.8));Head->SetRelativeLocation(FVector(0,0,139));}
    if(auto* M=Load(TEXT("Shrine"))){Relics->SetStaticMesh(M);bCustomRelics=true;}
    Columns->SetStaticMesh(Load(TEXT("Column")));Portals->SetStaticMesh(Load(TEXT("Portal")));
    // Optional validated rig only; missing/incompatible assets preserve the existing visual fallback.
    auto* Mesh=LoadObject<USkeletalMesh>(nullptr,TEXT("/Game/Generated/Awakening/Character/Returned.Returned"));
    if(Mesh&&Mesh->GetSkeleton()){
        for(const TCHAR* Clip:{TEXT("Idle"),TEXT("Walk"),TEXT("Run"),TEXT("Cast"),TEXT("Dodge"),TEXT("Hit")}){
            const FString Path=FString::Printf(TEXT("/Game/Generated/Awakening/Character/%s.%s"),Clip,Clip);
            auto* Anim=LoadObject<UAnimSequence>(nullptr,*Path);if(!Anim||Anim->GetSkeleton()!=Mesh->GetSkeleton()){RigClips.Reset();break;}RigClips.Add(Anim);
        }
        if(RigClips.Num()==6){Rig->SetSkeletalMeshAsset(Mesh);Rig->SetRelativeLocation(FVector::ZeroVector);Rig->SetVisibility(true);Body->SetVisibility(false);Head->SetVisibility(false);bRigReady=true;}
    }
}
void ASkellyCampaignPawn::Decorate(){
    Columns->ClearInstances();Portals->ClearInstances();
    // Decorative geometry stays outside walkable cells and cannot change authoritative collision.
    if(Columns->GetStaticMesh())for(int X=2;X<=10;X+=2){if(X==6)continue;
        for(int Y:{0,8}){auto T=Shape({X,Y},0,FVector(1));T.AddToTranslation(FVector(0,Y==0?90:-90,0));Columns->AddInstance(T,true);}}
    if(Portals->GetStaticMesh())for(int Y:{0,8}){auto T=Shape({6,Y},0,FVector(1));T.AddToTranslation(FVector(0,Y==0?105:-105,0));Portals->AddInstance(T,true);}
}
void ASkellyCampaignPawn::AnimateVisual(float Delta){
    const FVector Diff=Destination-GetActorLocation();const bool Moving=Diff.SizeSquared2D()>25;
    if(Moving){Stride+=Delta*12.f;const FRotator Face(0,Diff.Rotation().Yaw,0);VisualRoot->SetRelativeRotation(FMath::RInterpTo(VisualRoot->GetRelativeRotation(),Face,Delta,12));}
    if(bRigReady){int32 Clip=Moving?1:0;
        if(bActionMode){const auto Hero=ActionHero(0);if(Hero.invulnerable)Clip=4;else if(Hero.cooldown>=7)Clip=3;}
        if(ActiveRigClip!=Clip){ActiveRigClip=Clip;Rig->PlayAnimation(RigClips[Clip].Get(),Clip<=2);}
    }
    const float Bob=Moving&&!bRigReady?3.f*FMath::Sin(Stride):0.f;
    VisualRoot->SetRelativeLocation(FMath::VInterpTo(VisualRoot->GetRelativeLocation(),FVector(0,0,Bob),Delta,14));
}
void ASkellyCampaignPawn::StartScore(){
    if(!GetWorld()||GetNetMode()==NM_DedicatedServer||FParse::Param(FCommandLine::Get(),TEXT("SkellyMute")))return;
    const TCHAR* Names[]={TEXT("Explore"),TEXT("Combat"),TEXT("Ritual")};
    for(int32 I=0;I<3;++I){const FString Path=FString::Printf(TEXT("/Game/Generated/Awakening/Audio/%s.%s"),Names[I],Names[I]);auto* Sound=LoadObject<USoundWave>(nullptr,*Path);
        ScoreLayers.Add(Sound?UGameplayStatics::SpawnSound2D(this,Sound,Score.gains[I],1.f,0.f,nullptr,false,false):nullptr);
    }
}
void ASkellyCampaignPawn::UpdateScore(float Delta){
    if(ScoreLayers.Num()!=3)return;bool Combat=false,Ritual=false;
    if(bActionMode){Combat=ActionReady()&&ActionHero(0).shards==7&&!ActionVictory()&&!ActionDefeated();if(bExpedition)for(const auto& G:ActionRun.guards())if(G.hp>0&&(G.state==skelly::action::GuardState::chase||G.state==skelly::action::GuardState::windup))Combat=true;Ritual=ActionReady()&&(ActionHero(0).waltzReady>0||(IsResonant()&&(ActionHero(0).phrase>0||ActionHero(0).artCooldown>20)));}
    else if(bOnlineMode){if(Zone&&Zone->View().ready()){const auto& S=Zone->View().state();const auto& P=S.actors[S.self];Combat=P.stage==2&&S.enemyHp>0&&P.hp>0;Ritual=S.chapter>0&&P.stage==1&&P.shards==3&&!P.seal&&distance(P.pos,S.markers[2])==0;}}
    else{const auto& C=Session.campaign();const auto& W=C.world();const auto& P=W.player(0);Combat=P.stage==2&&W.enemy_hp()>0&&P.hp>0;Ritual=C.chapter()>0&&P.stage==1&&P.collected==3&&!P.seal&&distance(P.pos,W.marker(2))==0;}
    Score.update(Delta,Combat,Ritual);for(int32 I=0;I<3;++I)if(ScoreLayers[I])ScoreLayers[I]->SetVolumeMultiplier(Score.gains[I]);
}
void ASkellyCampaignPawn::Tick(float Delta){
    Super::Tick(Delta);UpdateScore(Delta);AnimateVisual(Delta);SetActorLocation(FMath::VInterpTo(GetActorLocation(),Destination,Delta,12));
    if(bSmokeMode||!GetWorld()||GetNetMode()!=NM_Standalone)return;
    if(bActionMode){TickAction(Delta);return;}
    if(bOnlineMode){
        if(!Zone)return;RefreshOnline();const double Time=GetWorld()->GetTimeSeconds();
        if(Zone->View().busy())return;
        if(Zone->View().needsSync()){InputBuffer.clear();if(Time>=NextPoll){Zone->Poll();NextPoll=Time+0.5;}return;}
        if(!InputBuffer.empty()){const auto Cmd=InputBuffer.front();if(Zone->Action(Cmd.action,Cmd.note))InputBuffer.pop();else if(Zone->View().state().complete)InputBuffer.clear();return;}
        if(Time>=NextAction){if(auto* PC=Cast<APlayerController>(GetController())){
            Action A=Action::wait;
            if(PC->IsInputKeyDown(EKeys::W)||PC->IsInputKeyDown(EKeys::Up))A=Action::north;
            else if(PC->IsInputKeyDown(EKeys::S)||PC->IsInputKeyDown(EKeys::Down))A=Action::south;
            else if(PC->IsInputKeyDown(EKeys::A)||PC->IsInputKeyDown(EKeys::Left))A=Action::west;
            else if(PC->IsInputKeyDown(EKeys::D)||PC->IsInputKeyDown(EKeys::Right))A=Action::east;
            if(A!=Action::wait&&Zone->Action(A,0)){NextAction=Time+.45;return;}
        }}
        if(Time>=NextPoll){Zone->Poll();NextPoll=Time+.2;}return;
    }
    if(Session.campaign().finished()||Session.full())return;
    const double Now=GetWorld()->GetTimeSeconds();if(Now<NextAction)return;
    Action A=Action::wait;int Note=0;
    if(!InputBuffer.empty()){const auto Cmd=InputBuffer.front();A=Cmd.action;Note=Cmd.note;InputBuffer.pop();}
    else if(auto* PC=Cast<APlayerController>(GetController())){
        if(PC->IsInputKeyDown(EKeys::W)||PC->IsInputKeyDown(EKeys::Up))A=Action::north;
        else if(PC->IsInputKeyDown(EKeys::S)||PC->IsInputKeyDown(EKeys::Down))A=Action::south;
        else if(PC->IsInputKeyDown(EKeys::A)||PC->IsInputKeyDown(EKeys::Left))A=Action::west;
        else if(PC->IsInputKeyDown(EKeys::D)||PC->IsInputKeyDown(EKeys::Right))A=Action::east;
    }
    const auto& W=Session.campaign().world();const auto& P=W.player(0);
    if(A==Action::wait&&!(P.stage==2&&P.hp>0&&W.enemy_hp()>0))return;
    // Fixed cadence with autonomous enemy turns, independent of key repeat / frame rate.
    NextAction=Now+.45;LastResult=int32(Session.act(A,Note));Refresh(A==Action::respawn);
    if(A==Action::interact||A==Action::respawn||Session.count()-LastSavedCount>=12)SaveCheckpoint();
}
void ASkellyCampaignPawn::Act(Action A,int Note){if(!GetWorld()||GetNetMode()!=NM_Standalone)return;if(bActionMode){if(!bActionOnline&&A==Action::respawn&&(ActionRun.victory()||ActionRun.defeated())){ActionRun=skelly::action::Dungeon(ActionRun.layout(),bActionDuo?2u:1u,bExpedition,bExpedition&&FParse::Param(FCommandLine::Get(),TEXT("SkellyResonant")));ActionInputs={};ActionNotes.Reset();ActionStrikeQueued={};ActionAccumulator=0;RefreshAction(true);}else if(A==Action::pulse)ActionStrikeQueued[0]=true;else if(A==Action::interact)ActionInputs[0].interact=true;else if(A==Action::dodge)ActionInputs[0].dodge=true;else if(A==Action::note&&IsResonant()&&Note>=0&&Note<4&&ActionNotes.Num()<8)ActionNotes.Add(unsigned(Note+1));return;}if(bOnlineMode&&(!Zone||Zone->View().needsSync()||Zone->View().state().complete))return;InputBuffer.push(A,Note);}
void ASkellyCampaignPawn::SetupPlayerInputComponent(UInputComponent* Input){Super::SetupPlayerInputComponent(Input);
#define B(Key,Fn) Input->BindKey(EKeys::Key,IE_Pressed,this,&ASkellyCampaignPawn::Fn)
    B(W,North);B(S,South);B(A,West);B(D,East);B(Up,North);B(Down,South);B(Left,West);B(Right,East);B(E,Interact);B(F,Pulse);B(SpaceBar,Dodge);B(R,Rest);B(T,Return);B(Period,Wait);B(One,N0);B(Two,N1);B(Three,N2);B(Four,N3);B(Five,N4);B(Six,N5);B(Seven,N6);B(Eight,N7);B(Nine,N8);B(Zero,N9);B(Hyphen,N10);B(Equals,N11);B(G,Waltz);B(U,PartnerStrike);B(P,PartnerInteract);B(O,PartnerDodge);B(H,PartnerWaltz);
#undef B
}
#define ACT(Fn,Name) void ASkellyCampaignPawn::Fn(){Act(Action::Name);}
ACT(North,north) ACT(South,south) ACT(West,west) ACT(East,east) ACT(Interact,interact) ACT(Pulse,pulse) ACT(Dodge,dodge) ACT(Rest,rest) ACT(Return,respawn) ACT(Wait,wait)
#undef ACT
#define NOTE(N) void ASkellyCampaignPawn::N##N(){Act(Action::note,N);}
NOTE(0) NOTE(1) NOTE(2) NOTE(3) NOTE(4) NOTE(5) NOTE(6) NOTE(7) NOTE(8) NOTE(9) NOTE(10) NOTE(11)
#undef NOTE
ASkellyCampaignMode::ASkellyCampaignMode(){DefaultPawnClass=ASkellyCampaignPawn::StaticClass();HUDClass=ASkellyCampaignHUD::StaticClass();}
void ASkellyCampaignMode::BeginPlay(){Super::BeginPlay();if(auto* Sun=GetWorld()->SpawnActor<ADirectionalLight>(FVector(0,0,1200),FRotator(-50,-35,0))){Sun->GetLightComponent()->SetMobility(EComponentMobility::Movable);Sun->GetLightComponent()->SetIntensity(3.0f);Sun->GetLightComponent()->SetLightColor(FLinearColor(.65,.77,.95));}}
void ASkellyCampaignHUD::DrawHUD(){Super::DrawHUD();const auto* P=Cast<ASkellyCampaignPawn>(GetOwningPawn());if(!Canvas||!P||!GEngine)return;
    if(P->IsActionMode()){
        const auto H=P->ActionHero(0);const auto B=P->ActionBoss();
        const float Width=float(Canvas->SizeX),Height=float(Canvas->SizeY),Panel=FMath::Min(380.f,Width-24.f);
        DrawRect(FLinearColor(.015,.025,.02,.88),12,12,Panel,100);
        DrawText(P->IsExpedition()?TEXT("EXPEDITION / THE THREE ALTARS"):TEXT("AWAKENING / THE GUARDIAN TRIAL"),FLinearColor(.65,1,.76),24,20,GEngine->GetSmallFont(),1.2);
        DrawText(!P->ActionReady()?TEXT("Connecting to local action party"):P->ActionVictory()?(P->IsActionOnline()?TEXT("Trial complete"):TEXT("Trial complete - T to retry")):P->ActionDefeated()?(P->IsActionOnline()?TEXT("Trial ended"):TEXT("Returned to the Veil - T to retry")):H.shards==7?TEXT("Defeat the guardian"):(P->IsExpedition()?TEXT("Defeat wardens; recover their fragments"):TEXT("Recover the three fragments")),FLinearColor::White,24,49,GEngine->GetSmallFont(),1.05);
        DrawText(FString::Printf(TEXT("Fragments %d/3   Waltzes %u"),int(bool(H.shards&1))+int(bool(H.shards&2))+int(bool(H.shards&4)),P->ActionWaltzes()),FLinearColor(.8,.9,.8),24,76,GEngine->GetSmallFont(),1.05);
        DrawRect(FLinearColor(.015,.025,.02,.88),12,Height-95,Panel,83);
        DrawText(FString::Printf(TEXT("HP %d   Pulse %d"),H.hp,H.pulse),FLinearColor::White,24,Height-89,GEngine->GetSmallFont(),1.1);
        DrawRect(FLinearColor(.08,.12,.08),24,Height-63,Panel-24,9);DrawRect(FLinearColor(.22,.75,.40),24,Height-63,(Panel-24)*float(H.hp)/100.f,9);
        DrawRect(FLinearColor(.12,.10,.17),24,Height-45,Panel-24,9);DrawRect(FLinearColor(.48,.36,.78),24,Height-45,(Panel-24)*float(H.pulse)/100.f,9);
        if(H.shards==7&&!P->ActionVictory()){
            const float BW=FMath::Min(440.f,Width*.45f),BX=(Width-BW)*.5f;
            DrawRect(FLinearColor(.08,.025,.025,.94),BX,126,BW,12);DrawRect(FLinearColor(.75,.18,.12),BX,126,BW*float(B.hp)/float(B.maxHP),12);
            DrawText(FString::Printf(TEXT("Guardian / phase %d   %d/%d"),B.phase,B.hp,B.maxHP),FLinearColor::White,BX,102,GEngine->GetSmallFont(),1.1);
        }
        DrawText(TEXT("WASD move | F strike | Space dodge | E interact | G Waltz"),FLinearColor(.85,.92,.85),24,Height-24,GEngine->GetSmallFont(),.9);
        if(P->IsExpedition())DrawText(FString::Printf(TEXT("Wardens %u/3 | E at sanctuary restores HP and Pulse"),P->ExpeditionGuardsDefeated()),FLinearColor(.85,.76,.5),24,118,GEngine->GetSmallFont(),.95);
        if(P->IsResonant()){
            const auto Cult=P->ExpeditionCultivation();
            const float ArtY=Height-193;DrawRect(FLinearColor(.015,.025,.02,.88),12,ArtY,Panel,90);
            DrawText(FString::Printf(TEXT("%s | Stage %d/9 | Mastery %d"),UTF8_TO_TCHAR(skelly::realm_name(Cult.realm)),int(Cult.level),int(Cult.masteryNotes)),FLinearColor(.75,.85,.72),24,ArtY+53,GEngine->GetSmallFont(),.85);
            DrawText(FString::Printf(TEXT("Resonance %u | Phrase %u | Arts %u"),H.resonance,H.phrase,H.artsCast),FLinearColor(.55,.95,.83),24,ArtY+6,GEngine->GetSmallFont(),.95);
            DrawText(TEXT("1 2 3 Echo | 2 3 2 Ward | 3 1 4 Runa"),FLinearColor(.85,.92,.85),24,ArtY+29,GEngine->GetSmallFont(),.85);
        }
        if(P->IsActionOnline())DrawText(P->ActionStatus(),FLinearColor(.65,.8,1),24,118,GEngine->GetSmallFont(),.95);
        else if(P->IsActionDuo())DrawText(FString::Printf(TEXT("Partner HP %d | IJKL move | U strike | O dodge | P interact | H Waltz"),P->ActionHero(1).hp),FLinearColor(.65,.8,1),24,P->IsExpedition()?143:118,GEngine->GetSmallFont(),.95);
        return;
    }if(P->IsOnlineMode()){
        DrawRect(FLinearColor(.015,.02,.02,.94),12,12,FMath::Min(680.f,float(Canvas->SizeX)-24.f),150);
        const auto* Z=P->GetZone();DrawText(TEXT("SKELLY ONLINE / COOPERATIVE PARTY"),FLinearColor(.65,.9,.8),24,20,GEngine->GetMediumFont(),1.1);
        DrawText(Z?Z->Status():TEXT("Missing or invalid local party token / port"),FLinearColor::White,24,50,GEngine->GetSmallFont(),1.1);
        if(Z&&Z->View().ready()){const auto& S=Z->View().state();const auto& A=S.actors[S.self];const auto& B=S.actors[1-S.self];
            DrawText(FString::Printf(TEXT("Chapter %d / 3   HP %d   Pulse %d   XP %d   Relics %d"),S.chapter+1,A.hp,A.mana,A.xp,A.relics),FLinearColor::White,24,76,GEngine->GetSmallFont(),1.1);
            DrawText(FString::Printf(TEXT("Partner HP %d   Guardian %d   Stage %d   Fragments %d/3"),B.hp,S.enemyHp,A.stage,int(bool(A.shards&1))+int(bool(A.shards&2))+int(bool(A.shards&4))),FLinearColor(.8,.9,1),24,100,GEngine->GetSmallFont(),1.05);
            const TCHAR* Tasks[]={TEXT("Speak to Keeper"),TEXT("Recover fragments / solve seal"),TEXT("Defeat guardian"),TEXT("Return to Keeper"),TEXT("Both players interact to advance")};
            DrawText(S.complete?TEXT("Campaign complete"):Tasks[A.stage],FLinearColor(.8,1,.75),24,124,GEngine->GetSmallFont(),1.05);
        }return;
    }
    const auto& C=P->GetCampaign();const auto& W=C.world();const auto& S=W.player(0);const TCHAR* Chapters[]={TEXT("Lantern Woods"),TEXT("Sunken Chapel"),TEXT("Sealed Vault")};const TCHAR* Stages[]={TEXT("Speak to the Keeper"),TEXT("Recover three fragments"),TEXT("Defeat the guardian"),TEXT("Return to the Keeper"),TEXT("Chapter complete: interact to continue")};const TCHAR* Results[]={TEXT("Accepted"),TEXT("Invalid"),TEXT("Replay"),TEXT("Locked"),TEXT("Out of range"),TEXT("Not enough Pulse"),TEXT("Cooldown"),TEXT("No effect")};
    DrawRect(FLinearColor(.015,.02,.02,.92),12,12,FMath::Min(680.f,float(Canvas->SizeX)-24.f),146);
    DrawText(FString::Printf(TEXT("SKELLY ONLINE / %s"),Chapters[C.chapter()]),FLinearColor(.7,1,.78),24,20,GEngine->GetMediumFont(),1.15);
    DrawText(C.finished()?TEXT("Campaign complete"):Stages[FMath::Min(S.stage,4u)],FLinearColor::White,24,50,GEngine->GetSmallFont(),1.2);
    DrawText(FString::Printf(TEXT("HP %d   Pulse %d   XP %d   Relics %d   Guardian %d"),S.hp,S.mana,C.xp(),C.relics(),W.enemy_hp()),FLinearColor::White,24,76,GEngine->GetSmallFont(),1.1);
    DrawText(FString::Printf(TEXT("%s   Fragments %d/3   Notes %d/3"),Results[FMath::Clamp(P->GetLastResult(),0,7)],int(bool(S.collected&1))+int(bool(S.collected&2))+int(bool(S.collected&4)),S.phrase_count),FLinearColor(.9,.85,.67),24,99,GEngine->GetSmallFont(),1.1);
    DrawText(TEXT("WASD / E interact / F pulse / Space dodge / R rest / T return / 1..0 - = notes"),FLinearColor(.8,.8,.8),24,125,GEngine->GetSmallFont(),.95);
}

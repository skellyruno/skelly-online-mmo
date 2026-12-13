#include "SkellyCampaignPawn.h"
#include "CampaignSmoke.h"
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
#include "Components/DirectionalLightComponent.h"
#include "Engine/Canvas.h"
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
    static ConstructorHelpers::FObjectFinder<UStaticMesh> Cube(TEXT("/Engine/BasicShapes/Cube.Cube"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> Sphere(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
    static ConstructorHelpers::FObjectFinder<UMaterialInterface> Mat(TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));BaseMaterial=Mat.Object;
    Body=CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Body"));Body->SetupAttachment(Pivot);Body->SetStaticMesh(Cube.Object);Body->SetRelativeLocation(FVector(0,0,65));Body->SetRelativeScale3D(FVector(.48,.38,1.05));Body->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Head=CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Head"));Head->SetupAttachment(Pivot);Head->SetStaticMesh(Sphere.Object);Head->SetRelativeLocation(FVector(0,0,143));Head->SetRelativeScale3D(FVector(.48,.48,.51));Head->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    auto Make=[&](const TCHAR* Name,UStaticMesh* Mesh){auto* C=CreateDefaultSubobject<UInstancedStaticMeshComponent>(FName(Name));C->SetupAttachment(Pivot);C->SetAbsolute(true,true,true);C->SetStaticMesh(Mesh);C->SetMobility(EComponentMobility::Movable);C->SetCollisionEnabled(ECollisionEnabled::NoCollision);return C;};
    Floor=Make(TEXT("Floor"),Cube.Object);Walls=Make(TEXT("Walls"),Cube.Object);Relics=Make(TEXT("Relics"),Sphere.Object);Guardian=Make(TEXT("Guardian"),Sphere.Object);Warning=Make(TEXT("Warning"),Cube.Object);Keeper=Make(TEXT("Keeper"),Sphere.Object);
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
    if(bSmokeMode||!GetWorld()||GetNetMode()!=NM_Standalone||Session.count()==LastSavedCount)return;
    const int32 Next=SaveSlot==0?1:0;const FString Path=CheckpointPath(Next);
    IFileManager::Get().MakeDirectory(*FPaths::GetPath(Path),true);
    const auto Encoded=Session.save();TArray<uint8> Bytes;Bytes.Append(Encoded.data(),static_cast<int32>(Encoded.size()));
    // Keep the last verified slot untouched; a partial write only damages the inactive slot.
    TArray<uint8> Readback;
    if(FFileHelper::SaveArrayToFile(MakeArrayView(Bytes),*Path)&&FFileHelper::LoadFileToArray(Readback,*Path)&&Readback==Bytes){SaveSlot=Next;LastSavedCount=Session.count();}
    else UE_LOG(LogTemp,Warning,TEXT("SKELLY_CHECKPOINT_WRITE_FAILED; previous slot retained"));
}
void ASkellyCampaignPawn::EndPlay(const EEndPlayReason::Type Reason){SaveCheckpoint();Super::EndPlay(Reason);}
void ASkellyCampaignPawn::BeginPlay(){
    Super::BeginPlay();
    bSmokeMode=FParse::Param(FCommandLine::Get(),TEXT("SkellySmoke"));
    if(bSmokeMode&&GetNetMode()==NM_Standalone){
        CampaignSave Test;const auto Result=run_campaign_smoke(Test);const auto Encoded=Test.save();CampaignSave Replay;
        const bool Success=Result.success&&Replay.load(Encoded.data(),Encoded.size())&&Replay.campaign().finished()&&Replay.campaign().xp()==450&&Replay.campaign().relics()==3;
        if(Success)UE_LOG(LogTemp,Display,TEXT("SKELLY_NATIVE_CAMPAIGN_SMOKE_PASS chapters=3 xp=450 relics=3"));
        else UE_LOG(LogTemp,Error,TEXT("SKELLY_NATIVE_CAMPAIGN_SMOKE_FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Success?0:1);return;
    }
    if(GetNetMode()==NM_Standalone)LoadCheckpoint();
    Colour(Body,BaseMaterial,FLinearColor(.09,.12,.13));Colour(Head,BaseMaterial,FLinearColor(.68,.68,.58));Colour(Floor,BaseMaterial,FLinearColor(.10,.15,.13));Colour(Walls,BaseMaterial,FLinearColor(.23,.25,.24));Colour(Relics,BaseMaterial,FLinearColor(.1,1,.35));Colour(Guardian,BaseMaterial,FLinearColor(.75,.17,.13));Colour(Warning,BaseMaterial,FLinearColor(1,.35,.05));Colour(Keeper,BaseMaterial,FLinearColor(.65,.52,.24));
    for(auto* C:{Floor.Get(),Walls.Get(),Relics.Get(),Guardian.Get(),Warning.Get(),Keeper.Get()})C->SetWorldTransform(FTransform::Identity);
    Refresh(true);
}
void ASkellyCampaignPawn::Refresh(bool Snap){
    const auto& W=Session.campaign().world();const auto& P=W.player(0);
    if(ShownChapter!=int32(Session.campaign().chapter())){
        ShownChapter=int32(Session.campaign().chapter());Floor->ClearInstances();Walls->ClearInstances();Keeper->ClearInstances();
        for(int Y=0;Y<9;++Y)for(int X=0;X<13;++X){Point Pt{X,Y};Floor->AddInstance(Shape(Pt,-22,FVector(1.94,1.94,.4)),true);if(!W.walkable(Pt))Walls->AddInstance(Shape(Pt,90,FVector(1.85,1.85,2.2)),true);}
        Keeper->AddInstance(Shape(keeper,95,FVector(.75,.75,1.9)),true);Snap=true;
    }
    Relics->ClearInstances();Guardian->ClearInstances();Warning->ClearInstances();
    for(unsigned I=0;I<3;++I)if(!(P.collected&(1u<<I)))Relics->AddInstance(Shape(W.marker(I),65,FVector(.5,.5,.75)),true);
    if(W.enemy_hp()>0)Guardian->AddInstance(Shape(W.enemy(),90,FVector(1.0,1.0,1.8)),true);
    if(W.target()>=0)Warning->AddInstance(Shape(W.strike(),3,FVector(1.8,1.8,.06)),true);
    Destination=At(P.pos);if(Snap)SetActorLocation(Destination);
}
void ASkellyCampaignPawn::Tick(float Delta){
    Super::Tick(Delta);SetActorLocation(FMath::VInterpTo(GetActorLocation(),Destination,Delta,12));
    if(bSmokeMode||!GetWorld()||GetNetMode()!=NM_Standalone||Session.campaign().finished()||Session.full())return;
    const double Now=GetWorld()->GetTimeSeconds();if(Now<NextAction)return;
    Action A=Action::wait;int Note=0;
    if(bPendingAction){A=PendingAction;Note=PendingNote;bPendingAction=false;}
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
void ASkellyCampaignPawn::Act(Action A,int Note){if(!GetWorld()||GetNetMode()!=NM_Standalone)return;if(bPendingAction)return;PendingAction=A;PendingNote=Note;bPendingAction=true;}
void ASkellyCampaignPawn::SetupPlayerInputComponent(UInputComponent* Input){Super::SetupPlayerInputComponent(Input);
#define B(Key,Fn) Input->BindKey(EKeys::Key,IE_Pressed,this,&ASkellyCampaignPawn::Fn)
    B(W,North);B(S,South);B(A,West);B(D,East);B(Up,North);B(Down,South);B(Left,West);B(Right,East);B(E,Interact);B(F,Pulse);B(SpaceBar,Dodge);B(R,Rest);B(T,Return);B(Period,Wait);B(One,N0);B(Two,N1);B(Three,N2);B(Four,N3);B(Five,N4);B(Six,N5);B(Seven,N6);B(Eight,N7);B(Nine,N8);B(Zero,N9);B(Hyphen,N10);B(Equals,N11);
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
void ASkellyCampaignHUD::DrawHUD(){Super::DrawHUD();const auto* P=Cast<ASkellyCampaignPawn>(GetOwningPawn());if(!Canvas||!P||!GEngine)return;const auto& C=P->GetCampaign();const auto& W=C.world();const auto& S=W.player(0);const TCHAR* Chapters[]={TEXT("Lantern Woods"),TEXT("Sunken Chapel"),TEXT("Sealed Vault")};const TCHAR* Stages[]={TEXT("Speak to the Keeper"),TEXT("Recover three fragments"),TEXT("Defeat the guardian"),TEXT("Return to the Keeper"),TEXT("Chapter complete: interact to continue")};const TCHAR* Results[]={TEXT("Accepted"),TEXT("Invalid"),TEXT("Replay"),TEXT("Locked"),TEXT("Out of range"),TEXT("Not enough Pulse"),TEXT("Cooldown"),TEXT("No effect")};
    DrawRect(FLinearColor(.015,.02,.02,.92),12,12,FMath::Min(680.f,float(Canvas->SizeX)-24.f),146);
    DrawText(FString::Printf(TEXT("SKELLY ONLINE / %s"),Chapters[C.chapter()]),FLinearColor(.7,1,.78),24,20,GEngine->GetMediumFont(),1.15);
    DrawText(C.finished()?TEXT("Campaign complete"):Stages[FMath::Min(S.stage,4u)],FLinearColor::White,24,50,GEngine->GetSmallFont(),1.2);
    DrawText(FString::Printf(TEXT("HP %d   Pulse %d   XP %d   Relics %d   Guardian %d"),S.hp,S.mana,C.xp(),C.relics(),W.enemy_hp()),FLinearColor::White,24,76,GEngine->GetSmallFont(),1.1);
    DrawText(FString::Printf(TEXT("%s   Fragments %d/3   Notes %d/3"),Results[FMath::Clamp(P->GetLastResult(),0,7)],int(bool(S.collected&1))+int(bool(S.collected&2))+int(bool(S.collected&4)),S.phrase_count),FLinearColor(.9,.85,.67),24,99,GEngine->GetSmallFont(),1.1);
    DrawText(TEXT("WASD / E interact / F pulse / Space dodge / R rest / T return / 1..0 - = notes"),FLinearColor(.8,.8,.8),24,125,GEngine->GetSmallFont(),.95);
}

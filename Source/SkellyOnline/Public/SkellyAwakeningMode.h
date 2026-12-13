#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "AwakeningRules.h"
#include "SkellyAwakeningMode.generated.h"

// Development-only adapter. GameMode exists on authority, not on remote clients.
// No RPCs, player-index authentication, replication, or presentation yet.
UCLASS()
class SKELLYONLINE_API ASkellyAwakeningMode : public AGameModeBase
{
    GENERATED_BODY()
public:
    UFUNCTION(BlueprintCallable, BlueprintAuthorityOnly, Category="Awakening Lab")
    void ResetSlice(int32 Players);
    UFUNCTION(BlueprintCallable, BlueprintAuthorityOnly, Category="Awakening Lab")
    int32 SubmitLocalAction(int32 PlayerIndex, int64 Sequence, int32 Action, int32 Note);
    UFUNCTION(BlueprintCallable, BlueprintAuthorityOnly, Category="Awakening Lab")
    void AdvanceSlice();
    UFUNCTION(BlueprintPure, Category="Awakening Lab")
    int32 ReadEnemyHP() const;
    UFUNCTION(BlueprintPure, Category="Awakening Lab")
    int32 ReadQuestStage(int32 PlayerIndex) const;
private:
    skelly::slice::World Rules{1};
};

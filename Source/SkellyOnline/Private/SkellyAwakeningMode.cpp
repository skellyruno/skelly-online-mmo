#include "SkellyAwakeningMode.h"
void ASkellyAwakeningMode::ResetSlice(int32 Players)
{
    if (HasAuthority()) Rules = skelly::slice::World(static_cast<unsigned>(FMath::Clamp(Players,1,2)));
}
int32 ASkellyAwakeningMode::SubmitLocalAction(int32 PlayerIndex, int64 Sequence, int32 Action, int32 Note)
{
    using namespace skelly::slice;
    if (!HasAuthority() || PlayerIndex < 0 || Sequence <= 0 || Action < 0 || Action > static_cast<int32>(skelly::slice::Action::respawn))
        return static_cast<int32>(Result::invalid);
    return static_cast<int32>(Rules.command(static_cast<unsigned>(PlayerIndex),static_cast<std::uint64_t>(Sequence),static_cast<skelly::slice::Action>(Action),Note));
}
void ASkellyAwakeningMode::AdvanceSlice() { if (HasAuthority()) Rules.step(); }
int32 ASkellyAwakeningMode::ReadEnemyHP() const { return Rules.enemy_hp(); }
int32 ASkellyAwakeningMode::ReadQuestStage(int32 PlayerIndex) const
{
    return PlayerIndex >= 0 && static_cast<unsigned>(PlayerIndex) < Rules.count() ? static_cast<int32>(Rules.player(static_cast<unsigned>(PlayerIndex)).stage) : -1;
}

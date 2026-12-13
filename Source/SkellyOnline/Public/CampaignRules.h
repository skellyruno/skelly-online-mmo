#pragma once
#include "AwakeningRules.h"
namespace skelly::slice {
// Local solo campaign wraps the exact existing World rules; no networking or online rewards.
class Campaign {
    World world_{1}; unsigned chapter_=0; int xp_=0, relics_=0;
    bool finished_=false; support::uint64_t sequence_=0;
public:
    const World& world()const{return world_;}
    unsigned chapter()const{return chapter_;}
    bool finished()const{return finished_;}
    int xp()const{return xp_+world_.player(0).xp;}
    int relics()const{return relics_+world_.player(0).relic;}
    Result act(Action a,int note=0){
        if(finished_)return Result::locked;
        if(world_.player(0).stage==4){
            if(a!=Action::interact)return Result::locked;
            if(chapter_==2){finished_=true;return Result::accepted;}
            xp_+=world_.player(0).xp; relics_+=world_.player(0).relic;
            ++chapter_;world_=World(1,chapter_);sequence_=0;return Result::accepted;
        }
        auto result=world_.command(0,++sequence_,a,note);world_.step();return result;
    }
};
}

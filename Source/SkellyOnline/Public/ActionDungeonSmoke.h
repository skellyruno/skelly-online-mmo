#pragma once
#include "ActionDungeon.h"
namespace skelly::action {
struct Smoke {bool success=false; unsigned phases=0,waltzes=0;int rewards=0;};
// Runs real fixed-step inputs against the production action rules. No hidden state mutation.
inline Smoke runSmoke(){
    Dungeon run(2);Smoke result;
    auto step=[&](Input in){run.step({in,in});};
    auto travel=[&](Vec goal){for(int k=0;k<1500;++k){const auto p=run.hero(0).pos;if(dist2(p,goal)<=400)return true;
        const int x=std::abs(p.x-goal.x)<=12?0:(goal.x>p.x?1:-1),y=std::abs(p.y-goal.y)<=12?0:(goal.y>p.y?1:-1);step({x,y});}return false;};
    for(Vec p:{Vec{5,9},Vec{5,3},Vec{5,15},Vec{12,15},Vec{18,15},Vec{18,9},Vec{18,7},Vec{19,7},Vec{19,3},Vec{18,3}}){if(!travel(centre(p)))return result;step({0,0,false,false,true});}
    if(run.hero(0).shards!=7||run.hero(1).shards!=7||!travel(centre({18,9})))return result;
    run.step({Input{0,0,false,false,false,true},Input{}});if(run.waltzes())return result;
    run.step({Input{},Input{0,0,false,false,false,true}});if(run.waltzes()!=1)return result;
    result.phases=1u<<unsigned(run.boss().phase);
    for(int k=0;k<1500&&!run.victory()&&!run.defeated();++k){const auto b=run.boss();const auto h=run.hero(0);Input in{0,0,true,b.telegraph==1&&!h.invulnerable};
        if(dist2(h.pos,b.pos)>410*410){in.x=(b.pos.x>h.pos.x)-(b.pos.x<h.pos.x);in.y=(b.pos.y>h.pos.y)-(b.pos.y<h.pos.y);}step(in);result.phases|=1u<<unsigned(run.boss().phase);}
    result.waltzes=run.waltzes();result.rewards=run.reward(0)+run.reward(1);result.success=run.victory()&&result.phases==14&&result.waltzes==1&&result.rewards==2;return result;
}
}

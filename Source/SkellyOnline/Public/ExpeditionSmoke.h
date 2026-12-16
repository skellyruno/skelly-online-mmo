#pragma once
#include "ActionDungeon.h"
namespace skelly::action {
struct ExpeditionSmoke {bool success=false;unsigned guards=0,phases=0,warningCount=0;std::uint64_t ticks=0;int health=0;};
inline ExpeditionSmoke runExpeditionSmoke(unsigned players=1){
    Dungeon d(expeditionLayout(),players,true);ExpeditionSmoke r;
    auto step=[&](Input i){
        const auto& h=d.hero(0);i.strike=true;
        for(const auto& g:d.guards())if(g.state==GuardState::windup&&g.timer==1&&!h.invulnerable)i.dodge=true;
        if(d.boss().telegraph==1&&!h.invulnerable)i.dodge=true;
        d.step({i,players==2?i:Input{}});for(const auto& g:d.guards())if(g.state==GuardState::windup&&g.timer==14)++r.warningCount;
        r.phases|=1u<<unsigned(d.boss().phase);
    };
    auto travel=[&](Vec goal){for(int k=0;k<1800;++k){auto p=d.hero(0).pos;if(dist2(p,goal)<=400)return true;
        if(d.defeated())return false;
        const int x=std::abs(p.x-goal.x)<=12?0:(goal.x>p.x?1:-1),y=std::abs(p.y-goal.y)<=12?0:(goal.y>p.y?1:-1);step({x,y});}return false;};
    auto acquire=[&](unsigned j){if(!travel(centre(d.layout().objectives[j])))return false;
        for(int k=0;k<500&&!(d.hero(0).shards&(1u<<j));++k)step({0,0,true,false,true});
        return (d.hero(0).shards&(1u<<j))!=0;};
    if(!travel(centre({7,11}))||!acquire(0)||!travel(centre({7,11}))||!travel(centre({15,11}))||!acquire(1)||!travel(centre({15,11}))||!travel(centre({25,11}))||!acquire(2)||!travel(centre({25,11}))||!travel(centre({27,11}))||!travel(centre({27,17})))return r;
    for(int k=0;k<1600&&!d.victory()&&!d.defeated();++k){const auto p=d.hero(0).pos,b=d.boss().pos;const bool chase=dist2(p,b)>400*400;step({chase?((b.x>p.x)-(b.x<p.x)):0,chase?((b.y>p.y)-(b.y<p.y)):0});}
    r.guards=d.guardsDefeated();r.ticks=d.ticks();r.health=d.hero(0).hp;r.success=d.victory()&&r.guards==3&&d.hero(0).shards==7&&r.phases==14&&d.reward(0)==1&&(players!=2||(d.hero(1).shards==7&&d.reward(1)==1));return r;
}
}

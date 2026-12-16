#include "ExpeditionSmoke.h"
#include <iostream>
#include <stdexcept>
#include <string>
using namespace skelly::action;
int n=0;void check(bool b,const char* what){++n;if(!b)throw std::runtime_error(std::string(what));}
int main(){
    auto map=expeditionLayout();check(map.valid(),"authored map connectivity");check(map.width==31&&map.height==23,"larger authored region");
    Dungeon old;check(!old.expedition()&&old.guardsDefeated()==0,"legacy mode unchanged");
    Dungeon d(map,1,true);check(d.expedition()&&d.guardsDefeated()==0,"three live guards");
    check(d.guards()[0].maxHP<d.guards()[1].maxHP&&d.guards()[1].maxHP<d.guards()[2].maxHP,"enemy archetypes");
    auto step=[&](Input i){d.step({i,{}});};
    auto travel=[&](Vec goal){for(int k=0;k<1500;++k){auto p=d.hero(0).pos;if(dist2(p,goal)<=400)return true;if(d.defeated())return false;int x=std::abs(p.x-goal.x)<=12?0:(goal.x>p.x?1:-1),y=std::abs(p.y-goal.y)<=12?0:(goal.y>p.y?1:-1);step({x,y,false,d.guards()[0].timer==1&&d.guards()[0].state==GuardState::windup});}return false;};
    check(travel(centre({7,11}))&&travel(centre({7,5})),"reach guarded altar");step({0,0,false,false,true});check(d.hero(0).shards==0,"alive guard seals relic");
    check(d.guards()[0].state!=GuardState::idle,"enemy reacts to hero");
    for(int k=0;k<80&&d.guards()[0].state!=GuardState::windup;++k)step({});
    check(d.guards()[0].state==GuardState::windup,"telegraphed guard attack");
    for(int k=0;k<20&&d.guards()[0].timer!=1;++k)step({});
    int hp=d.hero(0).hp;step({0,0,false,true});check(d.hero(0).hp==hp,"guard dodge window");
    for(int k=0;k<150&&d.guards()[0].hp;++k)step({0,0,true,d.guards()[0].state==GuardState::windup&&d.guards()[0].timer==1,true});
    check(d.guards()[0].hp==0&&d.guards()[0].state==GuardState::dead,"guard defeated");step({0,0,false,false,true});check(d.hero(0).shards==1,"altar unlocked after defeat");
    check(d.reward(0)==0,"no early guardian reward");
    Layout maze;maze.width=16;maze.height=12;maze.spawn={3,5};maze.guardian={14,10};maze.objectives={{{5,5},{13,2},{13,9}}};
    for(int y=0;y<maze.height;++y)for(int x=0;x<maze.width;++x)maze.floor[std::size_t(y*maxSide+x)]=!(x==4&&y>=2&&y<=8);
    check(maze.valid(),"navigation fixture valid");Dungeon path(maze,1,true);
    for(int k=0;k<600&&path.guards()[0].state!=GuardState::windup;++k)path.step({Input{},Input{}});
    check(path.guards()[0].state==GuardState::windup&&path.guards()[0].pos.x<4*cell,"guard navigates around obstructing wall");
    const auto r=runExpeditionSmoke();std::cout<<"Expedition: success="<<r.success<<" guards="<<r.guards<<" phases="<<r.phases<<" ticks="<<r.ticks<<" hp="<<r.health<<" warnings="<<r.warningCount<<'\n';
    check(r.success,"complete expedition");check(r.warningCount>0,"enemy attack presentation data");const auto duo=runExpeditionSmoke(2);check(duo.success,"local cooperative expedition");
    std::cout<<n<<" checks passed\n";
}

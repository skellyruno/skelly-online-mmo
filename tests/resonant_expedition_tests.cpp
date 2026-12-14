#include "ActionDungeon.h"
#include <iostream>
#include <stdexcept>
#include <string>
using namespace skelly::action;
int checks=0;
void check(bool b,const char* what){++checks;if(!b)throw std::runtime_error(std::string(what));}
int main(){
    Dungeon d(expeditionLayout(),1,true,true);
    auto step=[&](Input i={}){d.step({i,{}});};
    auto note=[&](unsigned n){Input i;i.note=n;step(i);};
    auto art=[&](unsigned a,unsigned b,unsigned c){note(a);note(b);note(c);};
    check(d.resonant()&&d.hero(0).resonance==100,"new mode");
    art(2,3,2);check(d.hero(0).artResult==2&&d.hero(0).artsCast==0&&d.hero(0).resonance==100,"ward locked");
    art(1,2,3);check(d.hero(0).artResult==4&&d.hero(0).resonance==100,"no target no cost");
    note(1);note(2);check(d.hero(0).phrase==12,"prefix stored");for(int i=0;i<60;++i)step();check(d.hero(0).phrase==0,"phrase timeout");
    note(1);note(4);check(d.hero(0).phrase==0,"bad phrase cleared");note(999);check(d.hero(0).phrase==0,"invalid note ignored");
    auto combat=[&](int x=0,int y=0,bool interact=false){bool dodge=false;for(const auto& g:d.guards())if(g.state==GuardState::windup&&g.timer==1&&!d.hero(0).invulnerable)dodge=true;if(d.boss().telegraph==1&&!d.hero(0).invulnerable)dodge=true;step({x,y,true,dodge,interact});};
    auto travel=[&](Vec goal,bool strike=true){for(int k=0;k<1800;++k){auto p=d.hero(0).pos;if(dist2(p,goal)<=400)return true;if(d.defeated())return false;const int x=std::abs(p.x-goal.x)<=12?0:(goal.x>p.x?1:-1),y=std::abs(p.y-goal.y)<=12?0:(goal.y>p.y?1:-1);if(strike)combat(x,y);else step({x,y});}return false;};
    check(travel(centre({7,11}),false)&&travel(centre({7,8}),false),"reach first warden");
    auto before=d.guards()[0].hp;check(before>0,"live target");art(1,2,3);check(d.guards()[0].hp==before-36&&d.hero(0).lastArt==1&&d.hero(0).artsCast==1,"echo damage");check(d.hero(0).resonance>=80&&d.hero(0).resonance<83,"echo cost");art(1,2,3);check(d.hero(0).artsCast==1&&d.hero(0).artResult==3,"art cooldown");
    auto acquire=[&](unsigned j){if(!travel(centre(d.layout().objectives[j])))return false;for(int k=0;k<500&&!(d.hero(0).shards&(1u<<j));++k)combat(0,0,true);return (d.hero(0).shards&(1u<<j))!=0;};
    check(acquire(0),"first cultivation trial");while(d.hero(0).artCooldown)step();art(2,3,2);check(d.hero(0).lastArt==2&&d.hero(0).invulnerable==20&&d.hero(0).artsCast==2,"ward unlocked and active");
    check(travel(centre({7,11}))&&travel(centre({15,11}))&&acquire(1),"second cultivation trial");while(d.hero(0).artCooldown)step();const int hp=d.hero(0).hp;art(3,1,4);check(d.hero(0).lastArt==3&&d.hero(0).hp==std::min(100,hp+22)&&d.hero(0).artsCast==3,"Runa restores HP");
    check(travel(centre({15,11}))&&travel(centre({25,11}))&&acquire(2),"third cultivation trial");check(travel(centre({25,11}))&&travel(centre({27,11}))&&travel(centre({27,17})),"reach final guardian");
    for(int k=0;k<1600&&!d.victory()&&!d.defeated();++k){auto p=d.hero(0).pos,b=d.boss().pos;bool chase=dist2(p,b)>400*400;combat(chase?((b.x>p.x)-(b.x<p.x)):0,chase?((b.y>p.y)-(b.y<p.y)):0);}
    check(d.victory()&&d.reward(0)==1&&d.hero(0).shards==7,"complete resonant expedition");Dungeon outOfOrder(expeditionLayout(),1,true,true);
    auto reach=[&](Vec goal){for(int k=0;k<1800;++k){auto p=outOfOrder.hero(0).pos;if(dist2(p,goal)<=400)return true;if(outOfOrder.defeated())return false;const int x=std::abs(p.x-goal.x)<=12?0:(goal.x>p.x?1:-1),y=std::abs(p.y-goal.y)<=12?0:(goal.y>p.y?1:-1);bool dodge=false;for(const auto& g:outOfOrder.guards())if(g.state==GuardState::windup&&g.timer==1&&!outOfOrder.hero(0).invulnerable)dodge=true;outOfOrder.step({Input{x,y,true,dodge,true},Input{}});}return false;};
    check(reach(centre({15,11}))&&reach(centre({15,17})),"reach second altar first");
    for(int k=0;k<300&&outOfOrder.guards()[1].hp;++k){const auto& g=outOfOrder.guards()[1];outOfOrder.step({Input{0,0,true,g.state==GuardState::windup&&g.timer==1,true},Input{}});}
    check(outOfOrder.guards()[1].hp==0,"out of order guard defeated");outOfOrder.step({Input{0,0,false,false,true},Input{}});check(outOfOrder.hero(0).shards==0,"out of order altar sealed until prerequisite");
    Dungeon old(expeditionLayout(),1,true);old.step({Input{0,0,false,false,false,false,1},Input{}});check(!old.resonant()&&old.hero(0).phrase==0,"legacy unchanged");
    std::cout<<checks<<" resonance/trial checks passed\n";
}

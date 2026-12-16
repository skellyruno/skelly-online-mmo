#include "AwakeningRules.h"
#include <iostream>
#include <string>
#include <sstream>
#include <cctype>
using namespace skelly::slice;
const char* stage_name(unsigned n) { constexpr const char* stages[]={"Speak to the Keeper","Recover three shards","Defeat the guardian","Return to the Keeper","Ritual complete"};return stages[std::min(n,4u)]; }
const char* result_name(Result r) { constexpr const char* names[]={"Accepted","Invalid command","Replay rejected","Blocked","Out of range","Not enough mana","Cooldown","No effect"};return names[static_cast<unsigned>(r)]; }
void show(const World& w) {
    std::cout<<"\nSKELLY ONLINE | AWAKENING RULES LAB | Turn "<<w.tick()<<"\n";
    for(int y=0;y<9;++y){ for(int x=0;x<13;++x){Point p{x,y}; char c=w.walkable(p)?'.':'#'; if(distance(p,keeper)==0)c='K'; for(unsigned i=0;i<3;++i) if(distance(p,shards[i])==0 && !(w.player(0).collected&(1u<<i)))c='*'; if(w.enemy_hp()>0&&distance(p,w.enemy())==0)c='E'; if(w.target()>=0&&distance(p,w.strike())==0)c='!'; for(unsigned i=0;i<w.count();++i)if(distance(p,w.player(i).pos)==0)c=char('1'+i); std::cout<<c<<' ';} std::cout<<'\n'; }
    for(unsigned i=0;i<w.count();++i){const auto& p=w.player(i);std::cout<<"P"<<i+1<<" HP "<<p.hp<<" | Mana "<<p.mana<<" | XP "<<p.xp<<" | Stage "<<stage_name(p.stage)<<" | Shards "<<((p.collected&1u)!=0)+((p.collected&2u)!=0)+((p.collected&4u)!=0)<<"/3 | Relic "<<p.relic<<"\n";}
    std::cout<<"Enemy HP "<<w.enemy_hp()<<" | K Keeper, * shard, E enemy, ! telegraph\n";
}
int main(int argc,char** argv){
    World w(argc>1&&std::string(argv[1])=="--coop"?2:1); std::array<std::uint64_t,2> seq{};
    std::cout<<"Local turn-based rules lab, NOT the Unreal client. Stage 0 talk to Keeper; 1 collect shards; 2 defeat enemy; 3 return; 4 complete.\nW A S D movement, I interact, P pulse, N 0..11 note, X dodge, R respawn, . wait, Q quit. In coop enter one action per player.\n";
    for(;;){show(w); for(unsigned id=0;id<w.count();++id){std::cout<<"Player "<<id+1<<"> "<<std::flush;std::string line;if(!std::getline(std::cin,line))return 0;std::istringstream in(line);char c='?';int note=0;in>>c;c=static_cast<char>(std::tolower(static_cast<unsigned char>(c))); Action a=Action::wait; switch(c){case 'q':case 'Q':return 0;case 'w':a=Action::north;break;case 's':a=Action::south;break;case 'a':a=Action::west;break;case 'd':a=Action::east;break;case 'i':a=Action::interact;break;case 'p':a=Action::pulse;break;case 'n':a=Action::note;if(!(in>>note))note=-1;break;case 'x':a=Action::dodge;break;case 'r':a=Action::respawn;break;case '.':break;default:std::cout<<"Invalid input; waiting.\n";break;} auto r=w.command(id,++seq[id],a,note);std::cout<<"Result "<<result_name(r)<<'\n';}w.step();}
}

#include "EtherealWaltz.h"
#include <stdexcept>
#include <iostream>
#include <string>
int main(){using namespace skelly;int checks=0;auto check=[&](bool v){if(!v)throw std::runtime_error("Waltz check "+std::to_string(checks+1));++checks;};
 EtherealWaltzState st{};WaltzParticipant p[4]={{1,0,0,50,true,0,1,true},{2,2,1,50,false,20,2,true},{3,3,1,50,true,0,3,false},{4,25,25,50,true,0,4,true}};
 check(!perform_ethereal_waltz(st,p,1,{1,2,3}).triggered);check(!perform_ethereal_waltz(st,p,4,{1,1,1}).triggered);
 auto out=perform_ethereal_waltz(st,p,4,{1,2,3});check(out.triggered&&out.linkedCount==2);check(out.harmonyScore==135);check(p[0].resonance==26&&p[1].resonance==26&&p[2].resonance==50&&p[3].resonance==50);check(st.completedWaltzes==1&&st.cooldownTicks==180);
 check(!perform_ethereal_waltz(st,p,4,{1,2,3}).triggered&&p[0].resonance==26);for(int i=0;i<180;++i)tick_waltz(st);check(st.cooldownTicks==0);
 p[1].entityId=1;check(!perform_ethereal_waltz(st,p,4,{1,2,3}).triggered);p[1].entityId=2;
 p[1].consented=false;check(!perform_ethereal_waltz(st,p,4,{1,2,3}).triggered);p[1].consented=true;
 check(!perform_ethereal_waltz(st,p,4,{1,2,3},std::numeric_limits<float>::quiet_NaN()).triggered);p[1].x=std::numeric_limits<float>::infinity();check(!perform_ethereal_waltz(st,p,4,{1,2,3}).triggered);p[1].x=2;
 p[1].timingOffsetMs=std::numeric_limits<int>::min();check(perform_ethereal_waltz(st,p,4,{3,1,4}).triggered);check(p[0].resonance==2&&p[1].resonance==2);std::cout<<checks<<" Waltz candidate checks passed\n";
}

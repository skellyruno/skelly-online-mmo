#include "ActionOnlineView.h"
#include <iostream>
#include <stdexcept>
#include <string>
using namespace skelly::action::online;
int main(int argc,char** argv){
    if(argc==2&&std::string(argv[1])=="--snapshots"){
        std::array<Session,2> sessions{};int count=0;Snapshot s;
        while(std::cin>>s.self>>s.accepted>>s.applied){
            for(auto& v:s.values)if(!(std::cin>>v))return 2;
            if(!s.valid())return 3;
            auto& session=sessions[static_cast<std::size_t>(s.self)];
            if(!session.beginPoll()||!session.receive(s))return 4;
            ++count;
        }
        if(!std::cin.eof()||!count)return 5;
        std::cout<<count<<" live snapshots validated\n";return 0;
    }
    int n=0;auto check=[&](bool b){if(!b)throw std::runtime_error("check "+std::to_string(n+1));++n;};Snapshot s;s.values={0,0,0,0,170,2,600,1800,100,100,0,0,0,0,0,0,600,1800,100,100,0,0,0,0,0,0,4000,1800,0,0,360,360,1,1,0,0,-1};check(s.valid());Session c;check(!c.beginInput());check(c.beginPoll());check(!c.beginPoll());check(c.receive(s));check(c.ready()&&!c.needsSync());check(c.beginInput()==1);check(!c.beginInput());s.accepted=1;check(c.receive(s));check(!c.beginInput());check(c.beginPoll());s.applied=1;s.values[0]=1;check(c.receive(s));check(c.beginInput()==2);c.failed();check(c.needsSync()&&!c.beginInput());check(c.beginPoll());check(c.receive(s));check(c.beginInput()==3);c.failed();check(c.beginPoll());auto bad=s;bad.values[8]=101;check(!c.receive(bad));check(c.needsSync());check(c.beginPoll());bad=s;bad.self=1;check(!c.receive(bad));check(c.beginPoll());bad=s;bad.values[0]=0;check(!c.receive(bad));check(c.beginPoll());s.accepted=3;s.applied=3;s.values[0]=2;check(c.receive(s));check(c.beginInput()==4);c.failed();check(c.beginPoll());s.values[1]=1;s.values[30]=0;s.values[14]=1;s.values[15]=1;check(c.receive(s));check(!c.beginInput());check(c.state().hero(0).contributed);check(c.state().boss().hp==0);check(c.state().victory());bad=s;bad.values[24]=0;bad.values[25]=1;check(!bad.valid());bad=s;bad.values[31]=0;check(!bad.valid());bad=s;bad.applied=4;check(!bad.valid());std::cout<<n<<" action client checks passed\n";}

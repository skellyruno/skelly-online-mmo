#pragma once
#include "CoreMinimal.h"
#include "Interfaces/IHttpRequest.h"
#include "ZoneView.h"
// Single in-flight HTTP request; only local development server permitted. Credentials never logged.
class SKELLYONLINE_API FSkellyZoneClient : public TSharedFromThis<FSkellyZoneClient> {
public:
    bool Configure(int32 Port,const FString& Token);
    void Poll();
    bool Action(skelly::slice::Action Action,int32 Note);
    void Stop();
    const skelly::online::Session& View()const{return Session;}
    FString Status()const{return StatusText;}
private:
    void Send(bool bAction,int32 Sequence=0,int32 Action=0,int32 Note=0);
    FString Base,Secret,StatusText=TEXT("Connecting");
    skelly::online::Session Session;
    FHttpRequestPtr Request;
};

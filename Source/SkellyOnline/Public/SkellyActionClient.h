#pragma once
#include "CoreMinimal.h"
#include "Interfaces/IHttpRequest.h"
#include "ActionOnlineView.h"
// Local development transport. One in-flight request; server owns the simulation.
class SKELLYONLINE_API FSkellyActionClient : public TSharedFromThis<FSkellyActionClient> {
public:
    bool Configure(int32 Port,const FString& Token);
    void Poll();
    bool Input(const skelly::action::Input& In);
    void Stop();
    const skelly::action::online::Session& View()const{return Session;}
    FString Status()const{return StatusText;}
private:
    void Send(const FString& Body);
    FString Base,Secret,StatusText=TEXT("Connecting to action party");
    skelly::action::online::Session Session;
    FHttpRequestPtr Request;
};

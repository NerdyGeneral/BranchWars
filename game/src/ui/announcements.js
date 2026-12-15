// The editor is private to this owner/month; only Stage touches the shared
// monthly draft. The live preview and results use the same engine-formatted plain text.
let announcementEditor={owner:null,campaign:null,cycle:null,resolution:null,stamp:null,audience:'public',text:'',review:null,notice:'',revision:0};
function resetAnnouncementEditor(){announcementEditor={...announcementEditor,owner:null,review:null,revision:announcementEditor.revision+1};}
function announcementEditorContext(v){return {campaign:presentationCampaignIdentity(v),attempt:connectionAttempt,connection:featureConnectionGeneration,link:linkSession,repository:gh,lan};}
function announcementEditorCurrent(v){return !!v&&draftOwner===v.me.id&&lastCycle===v.cycle&&announcementEditor.owner===v.me.id&&announcementEditor.cycle===v.cycle&&announcementEditor.resolution===v.resolutionId&&Object.entries(announcementEditorContext(v)).every(([key,value])=>announcementEditor[key]===value);}
function pendingAnnouncementEdits(v){
 if(!announcementEditorCurrent(v)||v.me.submitted||v.gameOver)return false;
 const staged=draft?.announcement,entered={audience:announcementEditor.audience,text:announcementEditor.text};
 return (Boolean(entered.text)||Boolean(staged))&&JSON.stringify(entered)!==JSON.stringify(staged||{audience:'public',text:''});
}
function announcementResolutionMarkup(v,text,index){
 const row=v.announcements?.[index];
 if(!row)return esc(text);
 const bank=[v.me,v.rival].find(p=>p.id===row.bankId);
 if(!bank||E.BankAnnouncements.format(bank,{audience:row.audience,text:row.text})!==text)return esc(text);
 const logo=typeof bankIdentityMarkup==='function'?bankIdentityMarkup(bank,{seat:bank===v.me?0:1,size:'small',showName:false}):'';
 return '<span class="bank-announcement-result">'+logo+'<span style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(text)+'</span></span>';
}
function renderBankAnnouncements(v){
 const mount=$('#bankAnnouncements');if(!mount||!draft)return;
 const expanded=typeof expandedInterfaceEnabled==='function'&&expandedInterfaceEnabled(v);
 const locked=Boolean(v.me.submitted||v.gameOver),staged=locked?(v.me.pendingAnnouncement??draft.announcement):draft.announcement,stamp=JSON.stringify(staged);
 if(!announcementEditorCurrent(v)||announcementEditor.stamp!==stamp){
  announcementEditor={...announcementEditorContext(v),owner:v.me.id,cycle:v.cycle,resolution:v.resolutionId,stamp,audience:staged?.audience||'public',text:staged?.text||'',review:null,notice:'',revision:announcementEditor.revision};
 }
 const revision=++announcementEditor.revision,disabled=locked?' disabled':'',state=announcementEditor;
 const stageLabel=expanded?(staged?'Update planned action':'Add to monthly plan'):'Stage announcement';
 // Core keeps this optional, no-effect editor one click away (collapsed) so it
 // does not sit between the key numbers; Expanded gives it its own page.
 const wasOpen=!expanded&&!!mount.querySelector?.('details.announcement-details')?.open,open=wasOpen||pendingAnnouncementEdits(v);
 const audienceName=staged?.audience==='shareholders'?'Shareholders':'Public',summaryState=staged?(locked?'locked in plan':'staged')+' · '+audienceName:locked?'none in the locked plan':'none staged';
 const intro='<p class="small">Send a joke or a statement to the public or your shareholders. Published statements appear first in the next month’s results for both players. They have no cost or gameplay effect.</p>';
 mount.innerHTML=(expanded?'<section class="financial-explanation" aria-labelledby="announcementTitle"><h2 id="announcementTitle">BANK ANNOUNCEMENTS</h2>'+intro:
  '<section class="financial-explanation announcement-panel" aria-labelledby="announcementTitle"><details class="announcement-details"'+(open?' open':'')+'><summary><h2 id="announcementTitle" class="announcement-heading">BANK ANNOUNCEMENT</h2> <span class="small muted">Optional · no gameplay effect · '+summaryState+'</span></summary>'+intro)+ 
  '<p id="announcementStatus" class="small" role="status"></p><div id="announcementStaged" class="notice"'+(staged?'':' hidden')+' style="white-space:pre-wrap;overflow-wrap:anywhere"></div>'+ 
  (expanded?'<fieldset class="interface-announcement-audience"><legend>Audience</legend><input type="hidden" id="announcementAudience"><button type="button" class="btn" data-announcement-audience="public"'+disabled+'>Public</button><button type="button" class="btn" data-announcement-audience="shareholders"'+disabled+'>Shareholders</button></fieldset>':'<div class="row"><label for="announcementAudience">Audience <select id="announcementAudience"'+disabled+'><option value="public">Public</option><option value="shareholders">Shareholders</option></select></label></div>')+ 
  '<label for="announcementText">Your announcement</label><textarea id="announcementText" rows="3" aria-describedby="announcementCount announcementPrivacy" style="display:block;width:100%;box-sizing:border-box;resize:vertical"'+disabled+'></textarea>'+ 
  '<p id="announcementCount" class="micro"></p><p id="announcementPrivacy" class="micro">Private until both plans resolve. The exact published text appears below as you type; '+stageLabel+' adds it to this month’s plan. Mark Ready locks it with your other instructions.</p>'+ 
  '<div id="announcementExactPreview" class="notice" hidden style="white-space:pre-wrap;overflow-wrap:anywhere"></div>'+ 
  '<div class="workbench-toolbar"><button type="button" class="btn" id="announcementStage" disabled>'+stageLabel+'</button><button type="button" class="btn" id="announcementRemove"'+(locked||!staged?' disabled hidden':'')+'>Remove announcement</button><button type="button" class="btn" id="announcementDiscard" hidden'+disabled+'>Discard edits</button></div>'+(expanded?'':'</details>')+'</section>';
 $('#announcementAudience').value=state.audience;$('#announcementText').value=state.text;
 const current=()=>{const now=currentView();return announcementEditor.revision===revision&&announcementEditorCurrent(now)&&!now.me.submitted&&!now.gameOver?now:null;};
 const status=text=>{$('#announcementStatus').textContent=text;state.notice=text;};
 const count=()=>{$('#announcementCount').textContent=E.BankAnnouncements.length(state.text)+' / '+E.BankAnnouncements.MAX_CHARACTERS+' characters';};
 const read=()=>({audience:$('#announcementAudience').value,text:$('#announcementText').value});
 // The exact preview follows the working text; Stage is enabled whenever that text is valid and differs from the plan.
 const refresh=()=>{
  const entered=read(),changed=JSON.stringify(entered)!==JSON.stringify({audience:staged?.audience||'public',text:staged?.text||''});
  $('#announcementDiscard').hidden=!changed;$('#announcementExactPreview').hidden=true;$('#announcementStage').disabled=true;state.review=null;
  if(!changed||locked)return false;
  try{const message=E.BankAnnouncements.validate(entered);state.review={message,stamp:JSON.stringify(entered)};$('#announcementExactPreview').textContent=E.BankAnnouncements.format(v.me,message);$('#announcementExactPreview').hidden=false;$('#announcementStage').disabled=false;status('Not in your plan yet. Check the exact published text below, then choose '+stageLabel+'.');return true;}
  catch(error){status(error.message);return false;}
 };
 const edited=()=>{if(!current())return;Object.assign(state,read());if(!refresh()&&$('#announcementDiscard').hidden)status(planStatus());count();};
 count();
 if(staged)$('#announcementStaged').textContent=E.BankAnnouncements.format(v.me,staged);
 const planStatus=()=>locked?(staged?'Announcement locked with your submitted plan.':'No announcement in the locked plan.'):(staged?'In this month’s plan. Edit the text to replace it, or remove it before Mark Ready.':'No announcement in this month’s plan.');
 status(state.notice||planStatus());
 refresh();
 $('#announcementText').addEventListener('input',edited);$('#announcementAudience').addEventListener('change',edited);
 if(expanded){$$('[data-announcement-audience]').forEach(button=>{button.setAttribute('aria-pressed',String(button.dataset.announcementAudience===state.audience));button.onclick=()=>{if(!current())return;$('#announcementAudience').value=button.dataset.announcementAudience;edited();$$('[data-announcement-audience]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.announcementAudience===state.audience)));};});}
 $('#announcementStage').addEventListener('click',()=>{
  const now=current();if(!now)return;
  if(!refresh()||state.review.stamp!==JSON.stringify(read()))return;
  draft.announcement=E.BankAnnouncements.validate(state.review.message);state.stamp=JSON.stringify(draft.announcement);state.review=null;state.notice='Announcement added to this month’s plan.';render();
 });
 $('#announcementRemove').addEventListener('click',()=>{if(!current())return;delete draft.announcement;state.stamp=undefined;state.audience='public';state.text='';state.review=null;state.notice='Announcement removed from this month’s plan.';render();});
 $('#announcementDiscard').addEventListener('click',()=>{if(!current())return;state.audience=draft.announcement?.audience||'public';state.text=draft.announcement?.text||'';state.review=null;state.notice='Unstaged edits discarded.';renderBankAnnouncements(currentView());});
}

do $fix$
declare f regprocedure := 'public.halapp_exchange(text,jsonb)'::regprocedure;
begin
 if (select md5(prosrc) from pg_proc where oid=f)='28e8b37c4a1baec3442b8620336e21c9' then
  perform notif_system from public.profiles limit 0;
  execute replace(pg_get_functiondef(f),'and notify_system is not false','and notif_system is not false');
 end if;
 if position('and notif_system is not false' in pg_get_functiondef(f))=0 then raise exception 'Unexpected exchange version'; end if;
end $fix$;

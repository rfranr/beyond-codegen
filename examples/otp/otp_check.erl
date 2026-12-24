-module(otp_check).
-export([run/0]).
run() ->
    logger:set_primary_config(level, critical),
    process_flag(trap_exit, true),
    Path = "/tmp/beyond-codegen-otp.term",
    good(Path),
    broken(Path),
    ok = file:delete(Path),
    io:format("PASS OTP permanent restart restores durable count~n"),
    io:format("PASS OTP temporary-child defect detected: worker absent~n").
good(Path) ->
    ok = file:write_file(Path, term_to_binary(0), [sync]),
    {ok, Sup} = ticket_sup:start_link(Path, permanent),
    1 = gen_server:call(ticket_worker, reserve),
    Old = whereis(ticket_worker),
    Monitor = monitor(process, Old),
    exit(Old, kill),
    receive {'DOWN', Monitor, process, Old, killed} -> ok after 3000 -> error(no_down) end,
    New = await_restart(Sup, Old, 100),
    true = is_pid(New),
    1 = gen_server:call(ticket_worker, get),
    stop(Sup).
broken(Path) ->
    {ok, Sup} = ticket_sup:start_link(Path, temporary),
    Old = whereis(ticket_worker),
    Monitor = monitor(process, Old),
    exit(Old, kill),
    receive {'DOWN', Monitor, process, Old, killed} -> ok after 3000 -> error(no_down) end,
    % A synchronous supervisor call is processed after its linked child's exit.
    [] = await_absent(Sup, 100),
    undefined = whereis(ticket_worker),
    stop(Sup).
await_restart(_Sup, _Old, 0) -> error(restart_timeout);
await_restart(Sup, Old, N) ->
    case supervisor:which_children(Sup) of
        [{ticket_worker, Pid, worker, _}] when is_pid(Pid), Pid =/= Old -> Pid;
        _ -> timer:sleep(10), await_restart(Sup, Old, N - 1)
    end.
await_absent(_Sup, 0) -> error(absent_timeout);
await_absent(Sup, N) ->
    case supervisor:which_children(Sup) of
        [] -> [];
        _ -> timer:sleep(10), await_absent(Sup, N - 1)
    end.
stop(Sup) ->
    Monitor = monitor(process, Sup),
    exit(Sup, shutdown),
    receive {'DOWN', Monitor, process, Sup, shutdown} -> ok after 3000 -> error(stop_timeout) end.

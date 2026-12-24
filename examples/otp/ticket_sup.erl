-module(ticket_sup).
-behaviour(supervisor).
-export([start_link/2, init/1]).
start_link(Path, Restart) -> supervisor:start_link(?MODULE, {Path, Restart}).
init({Path, Restart}) ->
    Flags = #{strategy => one_for_one, intensity => 2, period => 5},
    Child = #{id => ticket_worker, start => {ticket_worker, start_link, [Path]},
              restart => Restart, shutdown => 1000, type => worker},
    {ok, {Flags, [Child]}}.

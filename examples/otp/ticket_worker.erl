-module(ticket_worker).
-behaviour(gen_server).
-export([start_link/1, init/1, handle_call/3, handle_cast/2]).
start_link(Path) -> gen_server:start_link({local, ?MODULE}, ?MODULE, Path, []).
init(Path) ->
    {ok, Bytes} = file:read_file(Path),
    {ok, {Path, binary_to_term(Bytes, [safe])}}.
handle_call(get, _From, {Path, Count}) -> {reply, Count, {Path, Count}};
handle_call(reserve, _From, {Path, Count}) ->
    % Standalone recovery kernel, not the TypeScript domain or a power-loss-safe DB.
    Next = Count + 1,
    ok = file:write_file(Path, term_to_binary(Next), [sync]),
    {reply, Next, {Path, Next}}.
handle_cast(_Message, State) -> {noreply, State}.

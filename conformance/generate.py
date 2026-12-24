"""Test generation over specification inputs and graph edges; no business oracle."""
from collections import deque
from itertools import product
import random
import json


def ordered_edges(node):
    return sorted(node['edges'], key=lambda edge: json.dumps(edge['command'], sort_keys=True, separators=(',', ':')))


def bounded(graph, depth=3):
    yield []
    alphabet = sorted(graph['commands'], key=lambda command: json.dumps(command, sort_keys=True, separators=(',', ':')))
    for length in range(1, depth + 1):
        yield from (list(commands) for commands in product(alphabet, repeat=length))


def sampled(graph, count=200, length=12, seed=20261224):
    rng = random.Random(seed)
    for _ in range(count):
        state, commands = graph['initial'], []
        for _ in range(length):
            edge = rng.choice(ordered_edges(graph['nodes'][state]))
            commands.append(edge['command'])
            state = edge['to']
        yield commands


def transition_cover(graph):
    initial = graph['initial']
    access = {initial: []}
    todo = deque([initial])
    while todo:
        state = todo.popleft()
        for edge in ordered_edges(graph['nodes'][state]):
            path = access[state] + [edge['command']]
            yield path
            if edge['to'] not in access:
                access[edge['to']] = path
                todo.append(edge['to'])
    if len(access) != len(graph['nodes']):
        raise ValueError('Exporter included unreachable states')

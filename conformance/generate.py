"""Test generation over specification inputs and graph edges; no business oracle."""
from collections import deque
from itertools import product
import random


def bounded(graph, depth=3):
    yield []
    for length in range(1, depth + 1):
        yield from (list(commands) for commands in product(graph['commands'], repeat=length))


def sampled(graph, count=200, length=12, seed=20261224):
    rng = random.Random(seed)
    for _ in range(count):
        state, commands = graph['initial'], []
        for _ in range(length):
            edge = rng.choice(graph['nodes'][state]['edges'])
            commands.append(edge['command'])
            state = edge['to']
        yield commands


def transition_cover(graph):
    initial = graph['initial']
    access = {initial: []}
    todo = deque([initial])
    while todo:
        state = todo.popleft()
        for edge in graph['nodes'][state]['edges']:
            path = access[state] + [edge['command']]
            yield path
            if edge['to'] not in access:
                access[edge['to']] = path
                todo.append(edge['to'])
    if len(access) != len(graph['nodes']):
        raise ValueError('Exporter included unreachable states')

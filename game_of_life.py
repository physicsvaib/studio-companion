#!/usr/bin/env python3
"""Conway's Game of Life - A cellular automaton simulation."""

import random
from typing import Callable


class Grid:
    """Represents the 2D grid for Conway's Game of Life."""

    def __init__(self, width: int = 80, height: int = 30):
        self.width = width
        self.height = height
        # Initialize with random cells (1 = alive, 0 = dead)
        self.grid = [[random.randint(0, 1) for _ in range(width)] for _ in range(height)]

    def set_cell(self, x: int, y: int, value: int):
        """Set the state of a cell at position (x, y)."""
        if 0 <= x < self.width and 0 <= y < self.height:
            self.grid[y][x] = value

    def get_cell(self, x: int, y: int) -> int:
        """Get the state of a cell at position (x, y), padding with dead cells."""
        if 0 <= x < self.width and 0 <= y < self.height:
            return self.grid[y][x]
        return 0

    def count_neighbors(self, x: int, y: int) -> int:
        """Count the number of alive neighbors for a cell at (x, y)."""
        count = 0
        for dx in [-1, 0, 1]:
            for dy in [-1, 0, 1]:
                if dx == 0 and dy == 0:
                    continue
                neighbor = self.get_cell(x + dx, y + dy)
                count += neighbor
        return count

    def copy(self) -> 'Grid':
        """Create a deep copy of the grid."""
        new_grid = Grid(self.width, self.height)
        for y in range(self.height):
            for x in range(self.width):
                new_grid.set_cell(x, y, self.get_cell(x, y))
        return new_grid


class GameOfLife:
    """Conway's Game of Life simulation."""

    def __init__(self, width: int = 80, height: int = 30):
        self.grid = Grid(width, height)
        self.running = False
        self.speed = 100  # milliseconds between generations
        self.generation = 0

    def step(self):
        """Advance the simulation by one generation."""
        new_grid = self.grid.copy()

        for y in range(self.grid.height):
            for x in range(self.grid.width):
                neighbors = self.grid.count_neighbors(x, y)
                cell_state = self.grid.get_cell(x, y)

                # Apply Conway's rules
                if cell_state == 1:
                    # Alive cell survives with 2 or 3 alive neighbors
                    new_grid.set_cell(x, y, 1 if neighbors in (2, 3) else 0)
                else:
                    # Dead cell becomes alive with exactly 3 alive neighbors
                    new_grid.set_cell(x, y, 1 if neighbors == 3 else 0)

        self.grid = new_grid
        self.generation += 1

    def run(self):
        """Run the simulation automatically."""
        self.running = True
        while self.running:
            self.step()
            import time
            time.sleep(self.speed / 1000.0)

    def stop(self):
        """Stop the automatic simulation."""
        self.running = False


def draw_grid(grid, show_generation=False):
    """Draw the grid to stdout using ASCII characters."""
    alive_char = "█"
    dead_char = "░"

    for y in range(grid.height):
        line = ""
        for x in range(grid.width):
            cell_state = grid.get_cell(x, y)
            if show_generation:
                # Add generation number at the end of each row
                line += f"{alive_char if cell_state else dead_char} "
            else:
                line += alive_char if cell_state else dead_char
        print(line)

    if show_generation:
        print(f"Generation {grid.generation}")


def create_patterns(grid):
    """Create common Game of Life patterns."""

    # Glider - a famous moving pattern
    def glider(x, y):
        grid.set_cell(x + 1, y + 2, 1)
        grid.set_cell(x + 2, y + 1, 1)
        grid.set_cell(x + 2, y + 2, 1)
        grid.set_cell(x + 3, y + 0, 1)

    # Blinker - oscillates between horizontal and vertical line of 3
    def blinker(x, y):
        grid.set_cell(x + 1, y, 1)
        grid.set_cell(x + 2, y, 1)
        grid.set_cell(x + 3, y, 1)

    # Bead - oscillates between a vertical line of 3 and a horizontal line of 3
    def bead(x, y):
        grid.set_cell(x, y + 1, 1)
        grid.set_cell(x, y + 2, 1)
        grid.set_cell(x + 1, y + 2, 1)

    # R-pentomino - a famous pattern that eventually dies out
    def r_pentomino(x, y):
        grid.set_cell(x + 1, y + 1, 1)
        grid.set_cell(x + 2, y + 1, 1)
        grid.set_cell(x + 3, y + 1, 1)
        grid.set_cell(x + 2, y + 2, 1)

    # L-tromino - a simple pattern that evolves into a glider
    def l_tromino(x, y):
        grid.set_cell(x, y + 1, 1)
        grid.set_cell(x + 1, y + 1, 1)
        grid.set_cell(x + 2, y + 1, 1)

    # Random pattern
    def random_pattern(count=50):
        for _ in range(count):
            x = random.randint(0, grid.width - 1)
            y = random.randint(0, grid.height - 1)
            glider(x, y)

    return {
        "glider": glider,
        "blinker": blinker,
        "bead": bead,
        "r_pentomino": r_pentomino,
        "l_tromino": l_tromino,
        "random": random_pattern,
    }


def main():
    """Main function to run the Game of Life simulation."""

    # Create game instance
    game = GameOfLife(width=80, height=30)

    # Create patterns first (so they're available in main)
    patterns = create_patterns(game.grid)

    print("Conway's Game of Life")
    print("=" * 40)
    print("Press 's' to start/pause simulation\n" +
          "Press 'q' to quit\n" +
          "Press 'c' to clear grid\n" +
          "Press 'p' to add a pattern\n" +
          "Press 'g' to show generation numbers")
    print("=" * 40)

    # Add some initial patterns
    glider(10, 5)
    blinker(20, 8)
    bead(30, 12)
    r_pentomino(40, 15)
    l_tromino(50, 18)

    # Draw initial state
    draw_grid(game.grid, show_generation=False)

    while True:
        try:
            user_input = input("\n> ").strip().lower()

            if user_input == 'q':
                print("Goodbye!")
                break

            elif user_input == 's':
                game.running = not game.running
                status = "Running" if game.running else "Paused"
                print(f"Simulation {'started' if game.running else 'paused'}")

            elif user_input == 'c':
                # Clear the grid
                for y in range(game.grid.height):
                    for x in range(game.grid.width):
                        game.grid.set_cell(x, y, 0)
                print("Grid cleared.")
                draw_grid(game.grid, show_generation=False)

            elif user_input == 'p':
                pattern_type = input("Pattern name (glider, blinker, bead, r_pentomino, l_tromino, random): ").strip().lower()
                if pattern_type in patterns:
                    patterns[pattern_type](0, 0)
                    print(f"Added {pattern_type} pattern.")
                else:
                    print("Unknown pattern. Available: glider, blinker, bead, r_pentomino, l_tromino, random")

            elif user_input == 'g':
                draw_grid(game.grid, show_generation=True)

        except EOFError:
            break


if __name__ == "__main__":
    main()

use rand::Rng;
use std::io::{self, Write};

// Board representation: 0 = empty, 1 = X, 2 = O
type Board = [[u8; 3]; 3];

#[derive(Debug, Clone)]
pub enum GameResult {
    Draw,
    Win(u8), // 1 for X wins, 2 for O wins
}

struct TicTacToe {
    board: Board,
    current_player: u8,
    result: Option<GameResult>,
}

impl TicTacToe {
    pub fn new() -> Self {
        TicTacToe {
            board: [[0; 3]; 3],
            current_player: 1, // X starts
            result: None,
        }
    }

    fn print_board(&self) {
        println!("\n--- Board ---");
        for row in &self.board {
            println!(
                " | {} | {} | {} |",
                if *row[0] == 1 { "X" } else if *row[0] == 2 { "O" } else { "." },
                if *row[1] == 1 { "X" } else if *row[1] == 2 { "O" } else { "." },
                if *row[2] == 1 { "X" } else if *row[2] == 2 { "O" } else { "." },
            );
        }
        println!("-------------------");
    }

    fn is_valid_move(&self, row: usize, col: usize) -> bool {
        self.result.is_none() && self.board[row][col] == 0
    }

    pub fn make_move(&mut self, row: usize, col: usize) -> GameResult {
        if !self.is_valid_move(row, col) {
            return GameResult::Win(0); // Invalid move
        }

        self.board[row][col] = self.current_player;
        
        let result = self.check_winner();
        self.result = Some(result);
        
        // Switch player for next turn if game isn't over
        if result != GameResult::Draw && result != GameResult::Win(0) {
            self.current_player = 3 - self.current_player;
        }

        result
    }

    fn check_winner(&self) -> GameResult {
        // Check rows
        for row in &self.board {
            if row[0] == row[1] && row[1] == row[2] && row[0] != 0 {
                return GameResult::Win(row[0]);
            }
        }

        // Check columns
        for col in 0..3 {
            if self.board[0][col] == self.board[1][col] 
               && self.board[1][col] == self.board[2][col] 
               && self.board[0][col] != 0 {
                return GameResult::Win(self.board[0][col]);
            }
        }

        // Check diagonals
        if self.board[0][0] == self.board[1][1] 
           && self.board[1][1] == self.board[2][2] 
           && self.board[0][0] != 0 {
            return GameResult::Win(self.board[0][0]);
        }

        if self.board[0][2] == self.board[1][1] 
           && self.board[1][1] == self.board[2][0] 
           && self.board[0][2] != 0 {
            return GameResult::Win(self.board[0][2]);
        }

        // Check for draw
        if self.board.iter().flatten().all(|&x| x != 0) {
            return GameResult::Draw;
        }

        GameResult::Win(0) // No winner yet
    }

    fn is_game_over(&self) -> bool {
        self.result.is_some()
    }

    /// Dumb AI: Random available move
    pub fn dumb_ai_move(&mut self) -> (usize, usize) {
        let mut moves = Vec::new();
        for row in 0..3 {
            for col in 0..3 {
                if self.is_valid_move(row, col) {
                    moves.push((row, col));
                }
            }
        }

        if moves.is_empty() {
            return (0, 0); // Shouldn't happen
        }

        let rng = rand::thread_rng();
        let index = rng.gen_range(0..moves.len());
        moves[index]
    }
}

fn main() {
    let mut game = TicTacToe::new();

    println!("Welcome to Tic Tac Toe!");
    println!("Player X goes first.");
    println!("Enter row (0-2) and column (0-2) separated by space.\n");

    loop {
        game.print_board();

        if let Some(result) = game.result {
            match result {
                GameResult::Draw => {
                    println!("\nIt's a draw!");
                    break;
                }
                GameResult::Win(winner) => {
                    let winner_name = if winner == 1 { "X" } else { "O" };
                    println!("\nPlayer {} wins!", winner_name);
                    break;
                }
            }
        }

        // Player move
        print!("Enter your move (row col): ");
        io::stdout().flush().unwrap();

        let mut input = String::new();
        if io::stdin().read_line(&mut input).is_err() {
            println!("Invalid input. Try again.");
            continue;
        }

        let parts: Vec<&str> = input.trim().split_whitespace().collect();
        if parts.len() != 2 {
            println!("Please enter row and column separated by space.");
            continue;
        }

        let row: usize = match parts[0].parse() {
            Ok(r) => r,
            Err(_) => {
                println!("Invalid row number. Try again.");
                continue;
            }
        };

        let col: usize = match parts[1].parse() {
            Ok(c) => c,
            Err(_) => {
                println!("Invalid column number. Try again.");
                continue;
            }
        };

        if row >= 3 || col >= 3 {
            println!("Row and column must be between 0 and 2.");
            continue;
        }

        let result = game.make_move(row, col);
        match result {
            GameResult::Win(winner) => {
                let winner_name = if winner == 1 { "X" } else { "O" };
                println!("Player {} wins!", winner_name);
                break;
            }
            _ => {} // Continue to AI move
        }

        // AI move (dumb random)
        game.dumb_ai_move();
    }
}

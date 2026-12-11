use crate::{GameResult, TicTacToe};

#[test]
fn test_x_wins_horizontal() {
    let mut game = TicTacToe::new();
    
    // Player X makes 3 horizontal moves in a row
    for (row, col) in [(0, 0), (0, 1), (0, 2)] {
        assert_eq!(game.make_move(row, col), GameResult::Win(0));
    }
    
    assert_eq!(game.result, Some(GameResult::Win(1)));
}

#[test]
fn test_o_wins_horizontal() {
    let mut game = TicTacToe::new();
    
    // Player O makes 3 horizontal moves in a row (after X starts)
    for (row, col) in [(0, 2), (1, 0), (1, 1)] {
        assert_eq!(game.make_move(row, col), GameResult::Win(0));
    }
    
    assert_eq!(game.result, Some(GameResult::Win(2)));
}

#[test]
fn test_x_wins_vertical() {
    let mut game = TicTacToe::new();
    
    // Player X makes 3 vertical moves in a column
    for (row, col) in [(0, 1), (1, 1), (2, 1)] {
        assert_eq!(game.make_move(row, col), GameResult::Win(0));
    }
    
    assert_eq!(game.result, Some(GameResult::Win(1)));
}

#[test]
fn test_x_wins_diagonal() {
    let mut game = TicTacToe::new();
    
    // Player X wins with main diagonal
    for (row, col) in [(0, 0), (1, 1), (2, 2)] {
        assert_eq!(game.make_move(row, col), GameResult::Win(0));
    }
    
    assert_eq!(game.result, Some(GameResult::Win(1)));
}

#[test]
fn test_o_wins_diagonal() {
    let mut game = TicTacToe::new();
    
    // Player O wins with anti-diagonal (after X starts)
    for (row, col) in [(0, 2), (1, 1), (2, 0)] {
        assert_eq!(game.make_move(row, col), GameResult::Win(0));
    }
    
    assert_eq!(game.result, Some(GameResult::Win(2)));
}

#[test]
fn test_draw_detection() {
    let mut game = TicTacToe::new();
    
    // Fill the entire board with alternating moves
    for (row, col) in [(0, 0), (1, 1), (2, 2), (0, 2), (1, 0), (2, 1), 
                       (0, 1), (1, 2), (2, 0)] {
        assert_eq!(game.make_move(row, col), GameResult::Win(0));
    }
    
    assert_eq!(game.result, Some(GameResult::Draw));
}

#[test]
fn test_invalid_move_on_full_board() {
    let mut game = TicTacToe::new();
    
    // Fill the entire board
    for (row, col) in [(0, 0), (1, 1), (2, 2), (0, 2), (1, 0), (2, 1), 
                       (0, 1), (1, 2), (2, 0)] {
        game.make_move(row, col);
    }
    
    // Try to make a move on an already filled square
    let result = game.make_move(0, 0);
    assert_eq!(result, GameResult::Win(0)); // Should return Win(0) for invalid move
}

#[test]
fn test_invalid_move_out_of_bounds() {
    let mut game = TicTacToe::new();
    
    // Try to make a move outside the board
    let result = game.make_move(3, 1);
    assert_eq!(result, GameResult::Win(0)); // Should return Win(0) for invalid move
    
    let result = game.make_move(-1, 1);
    assert_eq!(result, GameResult::Win(0)); // Should return Win(0) for invalid move
}

#[test]
fn test_game_over_after_player_win() {
    let mut game = TicTacToe::new();
    
    // X wins on the first turn (impossible but tests state transition)
    assert_eq!(game.make_move(0, 0), GameResult::Win(0));
    assert_eq!(game.result, Some(GameResult::Win(1)));
    assert!(!game.is_game_over());
    
    // After a win, the game should be over
    let result = game.make_move(0, 1);
    assert_eq!(result, GameResult::Win(0));
    assert!(game.is_game_over());
}

#[test]
fn test_player_turn_switches_after_valid_move() {
    let mut game = TicTacToe::new();
    
    // X makes a move
    game.make_move(0, 0);
    assert_eq!(game.current_player, 2); // Should be O's turn now
    
    // O makes a move
    game.make_move(1, 1);
    assert_eq!(game.current_player, 1); // Should be X's turn again
}

#[test]
fn test_dumb_ai_moves_randomly() {
    let mut game = TicTacToe::new();
    
    // Make some moves to create available positions
    for (row, col) in [(0, 0), (1, 1)] {
        game.make_move(row, col);
    }
    
    // AI should make a valid move somewhere on the board
    let (row, col) = game.dumb_ai_move();
    assert!(game.is_valid_move(row, col));
}

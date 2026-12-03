const express = require('express');
const { getDashboardStats } = require('../controllers/adminController');
const {
  addBookCopies,
  createBook,
  deleteBook,
  deleteBookCopy,
  getBook,
  getBookOptions,
  listBooks,
  updateBook,
  updateCopyStatus
} = require('../controllers/adminBooksController');
const {
  createUser,
  deleteUser,
  getUser,
  listUsers,
  updateUser
} = require('../controllers/adminUsersController');
const {
  getLoanOptions,
  issueLoan,
  listLoans,
  returnLoan
} = require('../controllers/adminLoansController');
const {
  listReservations,
  updateReservationStatus
} = require('../controllers/adminReservationsController');
const { listFines, recordFinePayment } = require('../controllers/adminFinesController');
const { authenticateToken, requireAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken, requireAdmin);

router.get('/dashboard-stats', getDashboardStats);

router.get('/book-options', getBookOptions);
router.get('/books', listBooks);
router.post('/books', createBook);
router.get('/books/:id', getBook);
router.put('/books/:id', updateBook);
router.delete('/books/:id', deleteBook);
router.post('/books/:id/copies', addBookCopies);
router.put('/books/:id/copies/:copyId/status', updateCopyStatus);
router.delete('/books/:id/copies/:copyId', deleteBookCopy);

router.get('/users', listUsers);
router.post('/users', createUser);
router.get('/users/:id', getUser);
router.put('/users/:id', updateUser);
router.delete('/users/:id', deleteUser);

router.get('/loan-options', getLoanOptions);
router.get('/loans', listLoans);
router.post('/loans', issueLoan);
router.post('/loans/:id/return', returnLoan);

router.get('/reservations', listReservations);
router.put('/reservations/:id/status', updateReservationStatus);

router.get('/fines', listFines);
router.post('/fines/:id/payment', recordFinePayment);

module.exports = router;

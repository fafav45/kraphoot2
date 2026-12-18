-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Hôte : localhost:3306
-- Généré le : sam. 28 sep. 2024 à 23:23
-- Version du serveur : 10.5.23-MariaDB
-- Version de PHP : 8.1.25

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de données : `obamalou_kahoot`
--

-- --------------------------------------------------------

--
-- Structure de la table `kahootscores`
--

DROP TABLE IF EXISTS `kahootscores`;
CREATE TABLE `kahootscores` (
  `id` int(10) UNSIGNED NOT NULL,
  `pseudo` varchar(256) CHARACTER SET utf8 COLLATE utf8_general_ci NOT NULL,
  `quizz_id` int(10) UNSIGNED NOT NULL,
  `pin` int(11) DEFAULT NULL,
  `host_id` varchar(32) CHARACTER SET utf8 COLLATE utf8_general_ci NOT NULL,
  `score` int(11) NOT NULL,
  `timestamp` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

--
-- Tronquer la table avant d'insérer `kahootscores`
--

TRUNCATE TABLE `kahootscores`;
--
-- Déchargement des données de la table `kahootscores`
--

INSERT INTO `kahootscores` (`id`, `pseudo`, `quizz_id`, `pin`, `host_id`, `score`, `timestamp`) VALUES
(1, 'gg', 1, 0, '', 500, '2023-07-23 15:35:47'),
(2, 'Jérôme', 1, 0, '', 388, '2023-07-23 15:35:47'),
(3, 'Jérôme', 1, 0, '', 368, '2023-07-23 15:37:06'),
(4, 'Jérôme', 1, 0, '', 0, '2023-07-23 19:27:01'),
(5, 'Jérôme', 1, 0, '', 160, '2023-07-28 20:23:52'),
(6, 'Jérôme', 1, 27260, '', 377, '2023-07-28 20:36:41'),
(7, 'Jérôme', 1, 93147, '', 358, '2023-07-28 20:43:16'),
(15, 'Jérôme', 1, 54412, '', 313, '2023-07-29 16:37:09'),
(16, 'Jérôme', 1, 73444, '', 285, '2023-07-30 14:30:06'),
(17, 'Gwen', 1, 73444, '', 342, '2023-07-30 14:30:06'),
(18, 'Jérôme', 1, 71912, '', 0, '2023-07-30 20:10:00'),
(19, 'Gwen', 1, 71912, '', 322, '2023-07-30 20:10:00'),
(20, 'Jérôme', 1, 58670, '', 0, '2023-07-30 20:15:46'),
(21, 'Gwen', 1, 58670, '', 357, '2023-07-30 20:15:46'),
(22, 'Jérôme', 1, 38435, '5EcF4vmOEmLN6Hb3AAAI', 183, '2023-07-30 20:23:09'),
(23, 'Gwen', 1, 38435, '5EcF4vmOEmLN6Hb3AAAI', 150, '2023-07-30 20:23:09'),
(24, 'Jérôme', 1, 84966, 'fXMPjixCioesrNsLAAAF', 395, '2023-07-31 20:12:49'),
(25, 'Jérôme', 1, 28857, 'nXArUXzuPcsJtou5AAAD', 377, '2023-07-31 20:19:42'),
(26, 'Jérôme', 1, 26633, 'PSnqPt3VOuVe0qzWAAAE', 392, '2023-07-31 20:25:08'),
(27, 'Jérôme', 1, 15090, '_70AEIZIha9lsyaEAAAF', 190, '2023-08-01 07:13:56'),
(28, 'Jérôme', 1, 57449, '5VAQ6ZdeuIJbHBsRAAAH', 392, '2023-08-01 11:51:17'),
(29, 'Gwen', 1, 70568, 'C64tqMQnclI4pEabAAAH', 370, '2023-08-01 17:29:12'),
(30, 'Gwen', 1, 27730, '8_5KF3cs1TQ0W6DRAAAD', 0, '2023-08-01 19:54:20'),
(31, 'Jérôme', 1, 88195, '_hHqPEQedwSc-7zqAAAD', 187, '2023-08-02 17:06:56'),
(32, 'gg', 1, 19993, 'JonRFhznLzqczd40AAAD', 117, '2023-08-07 20:25:22'),
(33, 'gg', 1, 21999, 'pWFudn57uTvMzyJgAAAD', 290, '2023-08-08 14:36:49'),
(34, 'gg', 1, 25986, 'i7KZ6PGE15n3FerJAAAF', 363, '2023-08-13 19:19:24'),
(35, 'gg', 1, 10852, 'a6Ln1C2qdwJ6pE8aAAAF', 187, '2023-08-14 14:55:16'),
(36, 'gg', 1, 18777, 'wwUz47PjZwvQroWxAAAF', 363, '2023-08-14 15:06:24'),
(37, 'gg', 1, 15439, 'MIeI66PEewOhYKGvAAAF', 193, '2023-08-17 11:55:18'),
(38, 'gg', 1, 10299, 'UUJGJos-DAGVLo5MAAAM', 183, '2023-08-17 11:57:25'),
(39, 'gg', 1, 82922, 'PKT452Y6yVMSTpiBAAAG', 193, '2023-08-18 15:49:47'),
(40, 'Jerome Favier', 1, 95227, '2DQwtik8d5pCnzOGAAAF', 320, '2023-08-21 11:33:34'),
(41, 'Jerome Favier', 1, 79668, 'PrGNYK-cPBanzK-LAAAN', 0, '2023-08-21 11:34:59'),
(42, 'Jerome Favier', 1, 30142, 'J4eye4_40hrLp-ZRAAAG', 0, '2023-08-21 11:42:49'),
(43, 'Jérôme FAVIER', 1, 18389, 'JIe5Oommi2TKl6AiAAAH', 363, '2023-08-22 11:29:22'),
(44, 'Iphone', 4, 80449, 'ctuVbmTSsCKfZsJzAAAK', 0, '2023-08-29 20:31:15'),
(45, 'firefox', 4, 80449, 'ctuVbmTSsCKfZsJzAAAK', 163, '2023-08-29 20:31:15'),
(46, 'Iphone', 4, 80449, 'ctuVbmTSsCKfZsJzAAAK', 923, '2023-08-29 20:31:15'),
(47, 'edge', 4, 80449, 'ctuVbmTSsCKfZsJzAAAK', 633, '2023-08-29 20:31:15'),
(48, 'edge', 4, 61068, '8VSu9H_NAW2JMHgcAAAa', 1203, '2023-08-29 20:37:11'),
(49, 'firefox', 4, 61068, '8VSu9H_NAW2JMHgcAAAa', 527, '2023-08-29 20:37:11'),
(50, 'Iphone', 4, 61068, '8VSu9H_NAW2JMHgcAAAa', 1303, '2023-08-29 20:37:12'),
(51, 'edge', 1, 62899, '-76mN6f2RRNBhSIKAAAI', 190, '2023-08-30 15:58:15'),
(52, 'Gg', 5, 67162, 'NU0EvxRCkHA6GA-JAAAQ', 1008, '2023-10-17 20:12:50');

--
-- Index pour les tables déchargées
--

--
-- Index pour la table `kahootscores`
--
ALTER TABLE `kahootscores`
  ADD PRIMARY KEY (`id`);

--
-- AUTO_INCREMENT pour les tables déchargées
--

--
-- AUTO_INCREMENT pour la table `kahootscores`
--
ALTER TABLE `kahootscores`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=53;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;

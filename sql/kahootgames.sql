-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Hôte : localhost:3306
-- Généré le : sam. 28 sep. 2024 à 23:22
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
-- Structure de la table `kahootgames`
--

DROP TABLE IF EXISTS `kahootgames`;
CREATE TABLE `kahootgames` (
  `id` int(11) NOT NULL,
  `name` varchar(64) NOT NULL,
  `description` varchar(256) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_general_ci;

--
-- Tronquer la table avant d'insérer `kahootgames`
--

TRUNCATE TABLE `kahootgames`;
--
-- Déchargement des données de la table `kahootgames`
--

INSERT INTO `kahootgames` (`id`, `name`, `description`) VALUES
(4, 'Les animaux de la ferme', ''),
(5, 'Initiation SQL - 1', 'SQL niveau débutant'),
(6, 'Initiation SQL - 2', 'SQL niveau débutant');

--
-- Index pour les tables déchargées
--

--
-- Index pour la table `kahootgames`
--
ALTER TABLE `kahootgames`
  ADD PRIMARY KEY (`id`);
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
